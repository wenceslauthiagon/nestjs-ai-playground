jest.mock('@modelcontextprotocol/sdk/server/mcp.js', () => ({
  McpServer: jest.fn(),
}));
jest.mock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
  StdioServerTransport: jest.fn(),
}));
jest.mock('@modelcontextprotocol/sdk/server/streamableHttp.js', () => ({
  StreamableHTTPServerTransport: jest.fn(),
}));

import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { McpServerFactory } from '../../../src/mcp/mcp-server.factory';
import { MCP_SERVER_REGISTRY } from '../../../src/mcp/mcp.constants';
import type { McpServerRegistry } from '../../../src/mcp/interfaces/mcp-server-registry.interface';

const McpServerMock = McpServer as unknown as jest.Mock;
const StdioServerTransportMock = StdioServerTransport as unknown as jest.Mock;
const StreamableHTTPServerTransportMock =
  StreamableHTTPServerTransport as unknown as jest.Mock;

describe('McpServerFactory', () => {
  let factory: McpServerFactory;
  let registry: jest.Mocked<McpServerRegistry>;
  let values: Record<string, unknown>;

  beforeEach(async () => {
    jest.clearAllMocks();
    values = {
      MCP_SERVER_NAME: 'nestjs-ai-playground',
      MCP_SERVER_VERSION: '1.0.0',
    };
    registry = { register: jest.fn() };
    McpServerMock.mockImplementation(() => ({ connect: jest.fn() }));
    StdioServerTransportMock.mockImplementation(() => ({}));
    StreamableHTTPServerTransportMock.mockImplementation(() => ({}));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        McpServerFactory,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => {
              const value = values[key];
              if (value === undefined) {
                throw new Error(`Missing config: ${key}`);
              }
              return value;
            },
          },
        },
        { provide: MCP_SERVER_REGISTRY, useValue: registry },
      ],
    }).compile();

    factory = module.get<McpServerFactory>(McpServerFactory);
  });

  it('TC0001 - should create a server with default metadata and register tools', () => {
    const context = { remoteAddress: '127.0.0.1' };
    const server = factory.createServer(context);

    expect(McpServerMock).toHaveBeenCalledWith(
      { name: 'nestjs-ai-playground', version: '1.0.0' },
      { capabilities: { logging: {} } },
    );
    expect(registry.register).toHaveBeenCalledWith(server, context);
  });

  it('TC0002 - should use configured server metadata', () => {
    values.MCP_SERVER_NAME = 'custom-server';
    values.MCP_SERVER_VERSION = '2.0.0';

    factory.createServer();

    expect(McpServerMock).toHaveBeenCalledWith(
      { name: 'custom-server', version: '2.0.0' },
      { capabilities: { logging: {} } },
    );
  });

  it('TC0003 - should create a stateless Streamable HTTP transport', () => {
    factory.createHttpTransport();

    expect(StreamableHTTPServerTransportMock).toHaveBeenCalledWith({
      sessionIdGenerator: undefined,
    });
  });

  it('TC0004 - should connect a stdio transport', async () => {
    await factory.startStdio();

    const server = McpServerMock.mock.results[0].value as {
      connect: jest.Mock;
    };
    expect(StdioServerTransportMock).toHaveBeenCalled();
    expect(server.connect).toHaveBeenCalledWith(
      StdioServerTransportMock.mock.instances[0],
    );
  });
});
