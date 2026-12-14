import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateRouteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  routeName: string;
}