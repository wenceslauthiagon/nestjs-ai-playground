import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin',
    description: 'Usuário configurado em AUTH_USER_USERNAME',
  })
  @IsString()
  @IsNotEmpty()
  username!: string;

  @ApiProperty({
    example: 'admin123',
    description: 'Senha configurada em AUTH_USER_PASSWORD',
  })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
