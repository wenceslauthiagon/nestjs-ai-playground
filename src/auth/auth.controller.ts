import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ApiErrorResponses } from '../common/swagger/decorators/api-error-responses.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Autentica com o usuário padrão e emite um JWT',
    description:
      'Valida `username`/`password` contra `AUTH_USER_USERNAME`/`AUTH_USER_PASSWORD` e emite um JWT com expiração de `AUTH_JWT_EXPIRES_IN` (padrão 1h). Use o token como `Authorization: Bearer <token>` nos demais endpoints.',
  })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({
    description: 'Token JWT emitido.',
    schema: {
      example: {
        accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        tokenType: 'Bearer',
        expiresIn: '1h',
      },
    },
  })
  @ApiErrorResponses(
    'badRequest',
    'unauthorized',
    'tooManyRequests',
    'internal',
  )
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
