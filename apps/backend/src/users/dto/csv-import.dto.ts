import { ApiProperty } from '@nestjs/swagger';
import type {
  CsvImportConfirmResponse,
  CsvImportPreviewResponse,
  CsvImportPreviewRow,
} from '@up/shared';
import { Role } from '../../generated/prisma/enums.js';

export class CsvImportPreviewRowDto implements CsvImportPreviewRow {
  @ApiProperty({ type: Number, example: 2 })
  rowNumber!: number;

  @ApiProperty({ type: Boolean, example: true })
  valid!: boolean;

  @ApiProperty({ type: String, example: 'María Pérez' })
  fullName!: string;

  @ApiProperty({ type: String, example: 'maria.perez@gmail.com' })
  email!: string;

  @ApiProperty({ type: String, example: '20261001' })
  code!: string;

  @ApiProperty({ enum: Role, example: Role.STUDENT })
  role!: Role;

  @ApiProperty({ type: String, nullable: true, example: 'SIS' })
  careerCode!: string | null;

  @ApiProperty({ type: [String], example: [] })
  errors!: string[];
}

export class CsvImportPreviewResponseDto implements CsvImportPreviewResponse {
  @ApiProperty({ type: Number, example: 10 })
  totalRows!: number;

  @ApiProperty({ type: Number, example: 9 })
  validCount!: number;

  @ApiProperty({ type: Number, example: 1 })
  errorCount!: number;

  @ApiProperty({ enum: [',', ';'], example: ',' })
  delimiter!: ',' | ';';

  @ApiProperty({ type: [CsvImportPreviewRowDto] })
  rows!: CsvImportPreviewRowDto[];
}

export class CsvImportConfirmResponseDto implements CsvImportConfirmResponse {
  @ApiProperty({ type: Number, example: 9 })
  importedCount!: number;

  @ApiProperty({ type: Number, example: 9 })
  invitedCount!: number;
}
