import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { ReconciliationService } from './reconciliation.service';
import { RestaurantOrdersService } from '../restaurant-orders/restaurant-orders.service';
import { ReportFiltersDto } from './dto/report-filters.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../roles/entities/role.entity';

@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly reconciliationService: ReconciliationService,
    private readonly restaurantOrdersService: RestaurantOrdersService,
  ) {}

  @Get('reconciliation')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.CASHIER)
  @ApiOperation({
    summary: 'Short/excess check for a stock session (latest session when no ID is given)',
  })
  @ApiQuery({ name: 'sessionId', required: false, type: Number })
  getReconciliation(@Query('sessionId') sessionId?: string) {
    return this.reconciliationService.getSessionReconciliation(sessionId ? +sessionId : undefined);
  }

  @Get('sales')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get sales report (Admin only)' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'productId', required: false, type: Number })
  @ApiQuery({ name: 'sessionId', required: false, type: Number })
  @ApiQuery({ name: 'branchId', required: false, type: Number })
  getSalesReport(@Query() filters: ReportFiltersDto) {
    return this.reportsService.getSalesReport(filters);
  }

  @Get('stock')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get stock report (Admin only)' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'productId', required: false, type: Number })
  @ApiQuery({ name: 'sessionId', required: false, type: Number })
  @ApiQuery({ name: 'branchId', required: false, type: Number })
  getStockReport(@Query() filters: ReportFiltersDto) {
    return this.reportsService.getStockReport(filters);
  }

  @Get('wastage')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get wastage report (Admin only)' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'productId', required: false, type: Number })
  @ApiQuery({ name: 'branchId', required: false, type: Number })
  getWastageReport(@Query() filters: ReportFiltersDto) {
    return this.reportsService.getWastageReport(filters);
  }

  @Get('weekly-comparison')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get weekly sales comparison (Admin only)' })
  getWeeklyComparison() {
    return this.reportsService.getWeeklyComparison();
  }

  @Get('daily-summary')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get daily summary (Admin only)' })
  @ApiQuery({
    name: 'date',
    required: false,
    type: String,
    description: 'Date in YYYY-MM-DD format',
  })
  getDailySummary(@Query('date') date?: string) {
    return this.reportsService.getDailySummary(date);
  }

  @Get('stock-share')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get stock share report over time (Admin only)' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'partnerId', required: false, type: Number })
  @ApiQuery({ name: 'sessionId', required: false, type: Number })
  @ApiQuery({ name: 'branchId', required: false, type: Number })
  getStockShareReport(@Query() filters: ReportFiltersDto) {
    return this.reportsService.getStockShareReport(filters);
  }

  @Get('production')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get production report (Admin only)' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'productId', required: false, type: Number })
  @ApiQuery({ name: 'sessionId', required: false, type: Number })
  @ApiQuery({ name: 'branchId', required: false, type: Number })
  getProductionReport(@Query() filters: ReportFiltersDto) {
    return this.reportsService.getProductionReport(filters);
  }

  @Get('kitchen')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Kitchen session summary (dine-in vs takeaway, prep by product)' })
  @ApiQuery({ name: 'sessionId', required: true, type: Number })
  getKitchenReport(@Query('sessionId') sessionId: string, @Request() req) {
    return this.restaurantOrdersService.getKitchenSummary(+sessionId, req.user);
  }
}