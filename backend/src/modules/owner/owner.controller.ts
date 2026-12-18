import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../roles/entities/role.entity';
import { OwnerSummaryService } from './owner-summary.service';
import { OwnerAlertsService } from './owner-alerts.service';
import { OwnerNotificationsService } from './owner-notifications.service';
import { OwnerSalesStockService } from './owner-sales-stock.service';
import { OwnerCatalogService } from './owner-catalog.service';
import { PaymentsService } from '../sales/payments.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { RecordCreditPaymentDto } from './dto/record-credit-payment.dto';

@ApiTags('Owner')
@Controller('owner')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.ADMIN)
@ApiBearerAuth()
export class OwnerController {
  constructor(
    private readonly summary: OwnerSummaryService,
    private readonly alerts: OwnerAlertsService,
    private readonly notifications: OwnerNotificationsService,
    private readonly salesStock: OwnerSalesStockService,
    private readonly catalog: OwnerCatalogService,
    private readonly payments: PaymentsService,
  ) {}

  @Get('daily-summary')
  @ApiOperation({ summary: 'Money in / money out for one day, expected cash in drawer, stock check (Owner/Admin)' })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'YYYY-MM-DD, defaults to today' })
  getDailySummary(@Query('date') date?: string) {
    return this.summary.getDailySummary(date);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'Warning signs: edits/deletions, low prices, stock shortages, unusual wastage (Owner/Admin)' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'YYYY-MM-DD, defaults to 6 days before `to`' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'YYYY-MM-DD, defaults to today' })
  getAlerts(@Query('from') from?: string, @Query('to') to?: string) {
    return this.alerts.getAlerts(from, to);
  }

  @Get('trends')
  @ApiOperation({ summary: 'Daily sales/collected/expenses, best and worst sellers, expenses by category (Owner/Admin)' })
  @ApiQuery({ name: 'days', required: false, type: Number, description: '7–90, defaults to 30' })
  getTrends(@Query('days') days?: string) {
    return this.summary.getTrends(days);
  }

  @Get('credit')
  @ApiOperation({ summary: 'Customers who still owe money, biggest balance first (Owner/Admin)' })
  getCredit() {
    return this.summary.getCreditCustomers();
  }

  @Post('credit/pay')
  @ApiOperation({
    summary: 'Record cash/M-Pesa against an unpaid credit sale (clears debt when fully paid)',
  })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  recordCreditPayment(@Body() dto: RecordCreditPaymentDto, @Request() req) {
    return this.payments.createPayment(dto, req.user.userId);
  }

  @Get('credit/:customerId')
  @ApiOperation({ summary: 'Unpaid invoices for one customer (use walk-in for no customer)' })
  getCreditCustomer(@Param('customerId') customerId: string) {
    return this.summary.getCreditCustomerDetail(customerId);
  }

  @Get('reconciliation')
  @ApiOperation({
    summary:
      'Full product-by-product stock check (opening/incoming/closing/waste vs sales) for a day (Owner/Admin)',
  })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'YYYY-MM-DD, defaults to today' })
  getReconciliation(@Query('date') date?: string) {
    return this.summary.getReconciliation(date);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'Expense history for a date range (Owner/Admin, read-only)' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'YYYY-MM-DD, defaults to 6 days before to' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'YYYY-MM-DD, defaults to today' })
  @ApiQuery({ name: 'category', required: false, type: String })
  listExpenses(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('category') category?: string,
  ) {
    return this.summary.listExpenses({ from, to, category });
  }

  @Get('wastage')
  @ApiOperation({ summary: 'Wastage report for a date range (Owner/Admin, read-only)' })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  getWastage(@Query('from') from?: string, @Query('to') to?: string) {
    return this.summary.getWastage({ from, to });
  }

  @Get('sales')
  @ApiOperation({ summary: 'Sales list (Owner/Admin, read-only). Use date or dateFrom+dateTo.' })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'Single day YYYY-MM-DD' })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'paymentStatus', required: false, type: String, description: 'PAID | PARTIAL | PENDING' })
  listSales(
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('paymentStatus') paymentStatus?: string,
  ) {
    return this.salesStock.listSales({ date, dateFrom, dateTo, paymentStatus });
  }

  @Get('sales/sold')
  @ApiOperation({
    summary: 'What was sold by product (qty + KES) — owner view of stock sold / sales by product',
  })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  getSoldByProduct(
    @Query('date') date?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.salesStock.getSoldByProduct({ date, dateFrom, dateTo });
  }

  @Get('sales/:id')
  @ApiOperation({ summary: 'Sale detail with items and payments (Owner/Admin, read-only)' })
  getSale(@Param('id') id: string) {
    return this.salesStock.getSale(Number(id));
  }

  @Get('stock/sessions')
  @ApiOperation({ summary: 'Stock sessions for one day with kg/money totals (Owner/Admin, read-only)' })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'YYYY-MM-DD, defaults to today' })
  listStockSessions(@Query('date') date?: string) {
    return this.salesStock.listStockSessions(date);
  }

  @Get('stock/sessions/:id')
  @ApiOperation({ summary: 'Stock session detail with entries and sales-by-product (Owner/Admin, read-only)' })
  getStockSession(@Param('id') id: string) {
    return this.salesStock.getStockSession(Number(id));
  }

  @Get('stock/entries')
  @ApiOperation({ summary: 'Stock entries for a day or session (Owner/Admin, read-only)' })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'YYYY-MM-DD, defaults to today' })
  @ApiQuery({ name: 'sessionId', required: false, type: String, description: 'Optional session id filter' })
  listStockEntries(@Query('date') date?: string, @Query('sessionId') sessionId?: string) {
    return this.salesStock.listStockEntries(date, sessionId);
  }

  @Get('products')
  @ApiOperation({ summary: 'Product catalog (Owner/Admin, read-only — same as web)' })
  listProducts() {
    return this.catalog.listProducts();
  }

  @Get('customers')
  @ApiOperation({ summary: 'Customer directory (Owner/Admin, read-only — same as web)' })
  listCustomers() {
    return this.catalog.listCustomers();
  }

  @Get('suppliers')
  @ApiOperation({ summary: 'Supplier directory (Owner/Admin, read-only — same as web)' })
  listSuppliers() {
    return this.catalog.listSuppliers();
  }

  @Get('partners')
  @ApiOperation({ summary: 'Partner directory (Owner/Admin, read-only — same as web)' })
  listPartners() {
    return this.catalog.listPartners();
  }

  @Post('devices')
  @ApiOperation({ summary: 'Register this phone for owner push notifications' })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  registerDevice(@Body() dto: RegisterDeviceDto, @Request() req) {
    return this.notifications.registerDevice(req.user.userId, dto.token, dto.platform);
  }

  @Delete('devices/:token')
  @ApiOperation({ summary: 'Stop push notifications to this phone' })
  removeDevice(@Param('token') token: string, @Request() req) {
    return this.notifications.removeDevice(req.user.userId, token);
  }

  @Post('devices/test')
  @ApiOperation({ summary: 'Send a test notification to your registered phones' })
  sendTest(@Request() req) {
    return this.notifications.sendTest(req.user.userId);
  }
}
