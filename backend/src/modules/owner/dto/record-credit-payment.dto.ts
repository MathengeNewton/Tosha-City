import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { PaymentMethod } from '../../sales/entities/payment.enums';

export class RecordCreditPaymentDto {
  @ApiProperty({ description: 'Sale ID to settle', example: 1 })
  @IsNumber()
  saleId: number;

  @ApiProperty({ description: 'Amount received', example: 2000.0 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    description: 'How the customer paid',
    enum: [PaymentMethod.CASH, PaymentMethod.MPESA],
    example: PaymentMethod.CASH,
  })
  @IsIn([PaymentMethod.CASH, PaymentMethod.MPESA])
  method: PaymentMethod.CASH | PaymentMethod.MPESA;

  @ApiProperty({ description: 'M-Pesa reference (required for MPESA)', required: false })
  @IsOptional()
  @IsString()
  mpesaReference?: string;
}
