
export class CreateUserDto {
  full_name: string;

  email: string;

  password: string;

  phone?: string;

  role_id: number;
}
