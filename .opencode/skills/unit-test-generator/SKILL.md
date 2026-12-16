---
name: unit-test-generator
description: Gera suítes completas de testes unitários em TypeScript com Jest para controllers, services, use cases e handlers NestJS, com mocks tipados, fixtures determinísticas e padrão AAA. Use ao pedir testes, spec, cobertura ou "teste esta classe".
---

# Unit Test Generator

Gere um arquivo `.spec.ts` completo, tipado e pronto para rodar com Jest. Antes de escrever, **leia a classe testada** (e suas portas/dependências) para testar o comportamento real, não o suposto.

## Regras obrigatórias

1. **Local e estrutura**
   - Espelhe o caminho de `src/` em `test/unit/`: `src/auth/auth.service.ts` → `test/unit/auth/auth.service.spec.ts`.
   - `describe` hierárquico: Classe -> Método -> Cenário.
   - Cada `it` começa com ID sequencial único no arquivo, no formato `TC0001 - `, `TC0002 - `..., seguido de descrição clara em inglês.
     Exemplo: `it('TC0001 - should create a user when valid data is provided', ...)`.
2. **Padrão AAA:** cada teste tem os comentários `// Arrange`, `// Act` e `// Assert`.
3. **Cobertura obrigatória**
   - Caminho feliz.
   - Regras de negócio e valores de borda (ex.: página 1, tamanho mínimo/máximo, listas vazias).
   - Erros, exceções customizadas e falhas simuladas de dependências externas.
   - O projeto exige 100% de linhas/statements/funções e 85% de branches: cubra os ramos condicionais, não só as linhas.
4. **Montagem do teste (NestJS)**
   - Classe com injeção de dependência (controller, provider): use `Test.createTestingModule` com `providers: [{ provide: Token, useValue: { metodo: jest.fn() } }]`, seguindo os tokens/ports que a classe realmente injeta.
   - Para `ConfigService`, forneça um `useValue` com `get`/`getOrThrow` determinísticos ou derive defaults de `src/config/env.validation.ts` (como em `test/fixtures/`).
   - Classe simples (service, use case sem decorators): instancie diretamente com os mocks no construtor.
5. **Mocks e tipagem**
   - Mocke todas as dependências externas (ports, repositórios, APIs, filas, `ErrorHandlerService`) tipados como `jest.Mocked<T>`. Nunca use `any`.
   - Ao obter do módulo, use genéricos: `module.get<jest.Mocked<Port>>('Token')`.
   - Limpe os mocks com `afterEach(() => jest.clearAllMocks())`.
6. **Dados sintéticos**
   - Use fixtures determinísticas e compartilhadas em `test/fixtures/` quando o dado se repetir.
   - Para identificadores únicos, use `randomUUID` de `node:crypto`.
   - Só use `faker`/`uuid` se já forem dependências do projeto (verifique o `package.json`); nunca instale sem confirmar. Nunca use dados reais ou sensíveis.
7. **Testes de erro (sem falso positivo)**
   - Nunca use `try/catch` sem garantir que o erro ocorreu. Use `await expect(promise).rejects.toThrow(...)` (ou `.rejects.toBe(error)`).
   - Se a classe delega o erro a um handler em vez de relançar, use `expect.assertions(n)` e verifique os argumentos exatos recebidos pelo handler.
   - Verifique sempre os argumentos exatos (`toHaveBeenCalledWith`) e a contagem (`toHaveBeenCalledTimes`).
8. Todo código, nomes e descrições em **inglês**.

## Esqueleto de referência

```ts
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';

describe('OrderController', () => {
  let controller: OrderController;
  let findOrderInputPort: jest.Mocked<FindOrderInputPort>;
  let errorHandler: jest.Mocked<ErrorHandlerService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [
        { provide: 'FindOrderInputPort', useValue: { find: jest.fn() } },
        { provide: 'ErrorHandlerService', useValue: { handle: jest.fn() } },
      ],
    }).compile();

    controller = module.get(OrderController);
    findOrderInputPort = module.get<jest.Mocked<FindOrderInputPort>>('FindOrderInputPort');
    errorHandler = module.get<jest.Mocked<ErrorHandlerService>>('ErrorHandlerService');
  });

  afterEach(() => jest.clearAllMocks());

  describe('find', () => {
    it('TC0001 - should return the order when the port resolves', async () => {
      // Arrange
      const orderId = randomUUID();
      const expected = { id: orderId, customer: 'Jane Doe' };
      findOrderInputPort.find.mockResolvedValue(expected);

      // Act
      const result = await controller.find({ orderId });

      // Assert
      expect(findOrderInputPort.find).toHaveBeenCalledWith(orderId);
      expect(result).toEqual(expected);
    });

    it('TC0002 - should propagate the error when the port rejects', async () => {
      // Arrange
      const error = new Error('order not found');
      findOrderInputPort.find.mockRejectedValue(error);

      // Act & Assert
      await expect(controller.find({ orderId: randomUUID() })).rejects.toThrow(error);
    });
  });
});
```

## Formato da resposta

Entregue **apenas** o arquivo `.spec.ts` completo. Depois, se alguma regra de negócio do código original parecer ambígua, liste de forma breve os cenários cobertos e a suposição adotada.
