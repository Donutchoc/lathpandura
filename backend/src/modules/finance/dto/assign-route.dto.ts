import { IsDateString, IsInt } from 'class-validator';

export class AssignRouteDto {
  @IsInt()
  salesRepId: number;

  @IsDateString()
  assignedFrom: string;
}