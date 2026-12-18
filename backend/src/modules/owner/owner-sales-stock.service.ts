import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale, PaymentStatus } from '../sales/entities/sale.entity';
import { SaleItem } from '../sales/entities/sale-item.entity';
import { StockSession } from '../stock-sessions/entities/stock-session.entity';
import { StockEntry, StockEntryType } from '../stock-entries/entities/stock-entry.entity';
import { addDaysYmd, parseYmdToDate, sessionYmd, todayYmdInAppTz } from '../../common/time/app-time';
import { parseYmdParam } from './owner-summary.service';

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Read-only sales + stock views for the owner mobile app (not dashboard controllers). */
@Injectable()
export class OwnerSalesStockService {
  constructor(
    @InjectRepository(Sale) private readonly saleRepo: Repository<Sale>,
    @InjectRepository(SaleItem) private readonly saleItemRepo: Repository<SaleItem>,
    @InjectRepository(StockSession) private readonly sessionRepo: Repository<StockSession>,
    @InjectRepository(StockEntry) private readonly entryRepo: Repository<StockEntry>,
  ) {}

  async listSales(opts: {
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    paymentStatus?: string;
  } = {}) {
    const today = todayYmdInAppTz();
    let from: string;
    let to: string;
    if (opts.dateFrom || opts.dateTo) {
      from = parseYmdParam(opts.dateFrom, 'dateFrom', addDaysYmd(today, -6));
      to = parseYmdParam(opts.dateTo, 'dateTo', today);
      if (from > to) throw new BadRequestException('dateFrom must be on or before dateTo');
    } else {
      const ymd = parseYmdParam(opts.date, 'date', today);
      from = ymd;
      to = ymd;
    }

    const query = this.saleRepo
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.customer', 'customer')
      .leftJoinAndSelect('sale.soldBy', 'soldBy')
      .leftJoinAndSelect('sale.payments', 'payments')
      .leftJoinAndSelect('sale.items', 'items')
      .leftJoinAndSelect('items.product', 'product')
      .where('DATE(sale.soldAt) BETWEEN :from AND :to', { from, to });

    if (opts.paymentStatus) {
      const status = opts.paymentStatus.toUpperCase();
      if (!Object.values(PaymentStatus).includes(status as PaymentStatus)) {
        throw new BadRequestException('paymentStatus must be PAID, PARTIAL, or PENDING');
      }
      query.andWhere('sale.paymentStatus = :status', { status });
    }

    const sales = await query.orderBy('sale.soldAt', 'DESC').getMany();
    const mapped = sales.map((sale) => this.mapSaleListItem(sale));
    return {
      range: { from, to },
      count: mapped.length,
      total: round2(mapped.reduce((sum, s) => sum + s.totalAmount, 0)),
      sales: mapped,
    };
  }

  /** What was sold (qty + KES) by product — mirrors web “sales by product / stock sold”. */
  async getSoldByProduct(opts: { date?: string; dateFrom?: string; dateTo?: string } = {}) {
    const today = todayYmdInAppTz();
    let from: string;
    let to: string;
    if (opts.dateFrom || opts.dateTo) {
      from = parseYmdParam(opts.dateFrom, 'dateFrom', addDaysYmd(today, -6));
      to = parseYmdParam(opts.dateTo, 'dateTo', today);
      if (from > to) throw new BadRequestException('dateFrom must be on or before dateTo');
    } else {
      const ymd = parseYmdParam(opts.date, 'date', today);
      from = ymd;
      to = ymd;
    }

    const rows = await this.saleItemRepo
      .createQueryBuilder('item')
      .innerJoin('item.sale', 'sale')
      .leftJoin('item.product', 'product')
      .select('product.id', 'productId')
      .addSelect('product.name', 'product')
      .addSelect('product.unit', 'unit')
      .addSelect('COUNT(DISTINCT sale.id)', 'saleCount')
      .addSelect('SUM(item.quantity)', 'qty')
      .addSelect('SUM(item.totalPrice)', 'amount')
      .addSelect('AVG(item.unitPrice)', 'avgUnitPrice')
      .where('DATE(sale.soldAt) BETWEEN :from AND :to', { from, to })
      .groupBy('product.id')
      .addGroupBy('product.name')
      .addGroupBy('product.unit')
      .orderBy('amount', 'DESC')
      .getRawMany();

    const products = rows.map((r) => ({
      productId: r.productId ? Number(r.productId) : null,
      product: r.product ?? 'Unknown',
      unit: r.unit ?? null,
      saleCount: Number(r.saleCount) || 0,
      qty: round2(Number(r.qty) || 0),
      amount: round2(Number(r.amount) || 0),
      avgUnitPrice: round2(Number(r.avgUnitPrice) || 0),
    }));

    return {
      range: { from, to },
      summary: {
        productCount: products.length,
        saleLines: products.reduce((s, p) => s + p.saleCount, 0),
        totalQty: round2(products.reduce((s, p) => s + p.qty, 0)),
        totalAmount: round2(products.reduce((s, p) => s + p.amount, 0)),
      },
      products,
    };
  }

  async getSale(id: number) {
    const sale = await this.saleRepo.findOne({
      where: { id },
      relations: ['items', 'items.product', 'soldBy', 'session', 'customer', 'payments', 'payments.receivedBy'],
    });
    if (!sale) throw new NotFoundException(`Sale ${id} not found`);

    const paid = round2((sale.payments ?? []).reduce((sum, p) => sum + Number(p.amount || 0), 0));
    return {
      id: sale.id,
      saleNumber: sale.saleNumber,
      soldAt: sale.soldAt,
      sessionId: sale.sessionId,
      sessionDate: sale.session?.date ? sessionYmd(sale.session.date) : null,
      totalAmount: round2(Number(sale.totalAmount)),
      paid,
      owed: round2(Number(sale.totalAmount) - paid),
      paymentMethod: sale.paymentMethod,
      paymentStatus: sale.paymentStatus,
      customer: sale.customer
        ? { id: sale.customer.id, name: sale.customer.name, phone: sale.customer.phone ?? null }
        : null,
      soldBy: sale.soldBy ? { id: sale.soldBy.id, username: sale.soldBy.username } : null,
      items: (sale.items ?? []).map((item) => ({
        id: item.id,
        productId: item.productId,
        product: item.product?.name ?? null,
        unit: item.product?.unit ?? null,
        quantity: round2(Number(item.quantity)),
        unitPrice: round2(Number(item.unitPrice)),
        totalPrice: round2(Number(item.totalPrice)),
      })),
      payments: (sale.payments ?? []).map((p) => ({
        id: p.id,
        method: p.method,
        amount: round2(Number(p.amount)),
        receivedAt: p.receivedAt,
        receivedBy: p.receivedBy ? { id: p.receivedBy.id, username: p.receivedBy.username } : null,
      })),
    };
  }

  async listStockSessions(date?: string) {
    const ymd = parseYmdParam(date, 'date', todayYmdInAppTz());
    const sessions = await this.sessionRepo.find({
      where: { date: parseYmdToDate(ymd) },
      relations: ['openedBy'],
      order: { id: 'ASC' },
    });

    const details = await Promise.all(sessions.map((s) => this.mapSessionSummary(s)));
    return { date: ymd, count: details.length, sessions: details };
  }

  async getStockSession(id: number) {
    const session = await this.sessionRepo.findOne({
      where: { id },
      relations: ['openedBy'],
    });
    if (!session) throw new NotFoundException(`Stock session ${id} not found`);

    const [summary, entries] = await Promise.all([
      this.mapSessionSummary(session),
      this.listEntriesForSession(session.id),
    ]);
    return { ...summary, entries };
  }

  async listStockEntries(date?: string, sessionId?: string) {
    if (sessionId) {
      const id = parseInt(sessionId, 10);
      if (!Number.isFinite(id)) throw new NotFoundException('Invalid sessionId');
      const session = await this.sessionRepo.findOne({ where: { id } });
      if (!session) throw new NotFoundException(`Stock session ${id} not found`);
      const entries = await this.listEntriesForSession(id);
      return {
        date: sessionYmd(session.date),
        sessionId: id,
        count: entries.length,
        entries,
      };
    }

    const ymd = parseYmdParam(date, 'date', todayYmdInAppTz());
    const sessions = await this.sessionRepo.find({
      where: { date: parseYmdToDate(ymd) },
      order: { id: 'ASC' },
    });
    if (!sessions.length) {
      return { date: ymd, sessionId: null, count: 0, entries: [] };
    }

    const entries = (
      await Promise.all(sessions.map((s) => this.listEntriesForSession(s.id)))
    ).flat();
    return { date: ymd, sessionIds: sessions.map((s) => s.id), count: entries.length, entries };
  }

  private mapSaleListItem(sale: Sale) {
    const paid = round2((sale.payments ?? []).reduce((sum, p) => sum + Number(p.amount || 0), 0));
    const methods = [...new Set((sale.payments ?? []).map((p) => p.method))];
    const products = [...new Set((sale.items ?? []).map((i) => i.product?.name).filter(Boolean))];
    return {
      id: sale.id,
      saleNumber: sale.saleNumber,
      soldAt: sale.soldAt,
      totalAmount: round2(Number(sale.totalAmount)),
      paid,
      owed: round2(Number(sale.totalAmount) - paid),
      paymentMethod: sale.paymentMethod,
      paymentStatus: sale.paymentStatus,
      paymentMethods: methods.length ? methods : [sale.paymentMethod],
      customer: sale.customer?.name ?? 'Walk-in',
      customerId: sale.customerId ?? null,
      soldBy: sale.soldBy?.username ?? null,
      products,
      itemCount: (sale.items ?? []).length,
    };
  }

  private async mapSessionSummary(session: StockSession) {
    const rows = await this.entryRepo
      .createQueryBuilder('e')
      .select('e.type', 'type')
      .addSelect('COUNT(e.id)', 'count')
      .addSelect('COALESCE(SUM(e.quantity), 0)', 'quantity')
      .where('e.sessionId = :id', { id: session.id })
      .groupBy('e.type')
      .getRawMany();

    const byType: Record<string, { count: number; quantity: number }> = {};
    for (const type of Object.values(StockEntryType)) {
      byType[type] = { count: 0, quantity: 0 };
    }
    for (const row of rows) {
      byType[row.type] = {
        count: Number(row.count) || 0,
        quantity: round2(Number(row.quantity) || 0),
      };
    }

    const [salesCount, soldRow, collectedRow, salesByProduct] = await Promise.all([
      this.saleRepo.count({ where: { sessionId: session.id } }),
      this.saleItemRepo
        .createQueryBuilder('item')
        .innerJoin('item.sale', 'sale')
        .select('COALESCE(SUM(item.quantity), 0)', 'qty')
        .addSelect('COALESCE(SUM(item.totalPrice), 0)', 'amount')
        .where('sale.sessionId = :id', { id: session.id })
        .getRawOne(),
      this.saleRepo
        .createQueryBuilder('sale')
        .leftJoin('sale.payments', 'p')
        .select('COALESCE(SUM(p.amount), 0)', 'collected')
        .where('sale.sessionId = :id', { id: session.id })
        .getRawOne(),
      this.saleItemRepo
        .createQueryBuilder('item')
        .innerJoin('item.sale', 'sale')
        .leftJoin('item.product', 'product')
        .select('product.id', 'productId')
        .addSelect('product.name', 'product')
        .addSelect('product.unit', 'unit')
        .addSelect('SUM(item.quantity)', 'qty')
        .addSelect('SUM(item.totalPrice)', 'amount')
        .where('sale.sessionId = :id', { id: session.id })
        .groupBy('product.id')
        .addGroupBy('product.name')
        .addGroupBy('product.unit')
        .orderBy('amount', 'DESC')
        .getRawMany(),
    ]);

    const incomingKg = byType[StockEntryType.INCOMING]?.quantity ?? 0;
    const openingKg = byType[StockEntryType.OPENING]?.quantity ?? 0;
    const closingKg = byType[StockEntryType.CLOSING]?.quantity ?? 0;
    const wastageKg = byType[StockEntryType.WASTAGE]?.quantity ?? 0;
    const partnerShareKg = byType[StockEntryType.PARTNER_SHARE]?.quantity ?? 0;
    const productionUsageKg = byType[StockEntryType.PRODUCTION_USAGE]?.quantity ?? 0;
    const soldKg = round2(Number(soldRow?.qty) || 0);
    const availableKg = round2(openingKg + incomingKg - soldKg - wastageKg - partnerShareKg - productionUsageKg);

    return {
      id: session.id,
      date: sessionYmd(session.date),
      status: session.status,
      openedAt: session.openedAt,
      closedAt: session.closedAt,
      openedBy: session.openedBy?.username ?? null,
      salesCount,
      totals: {
        openingKg,
        incomingKg,
        soldKg,
        availableKg,
        wastageKg,
        partnerShareKg,
        productionUsageKg,
        closingKg,
        salesTotal: round2(Number(soldRow?.amount) || 0),
        collected: round2(Number(collectedRow?.collected) || 0),
      },
      salesByProduct: salesByProduct.map((r) => ({
        productId: r.productId ? Number(r.productId) : null,
        product: r.product ?? 'Unknown',
        unit: r.unit ?? null,
        qty: round2(Number(r.qty) || 0),
        amount: round2(Number(r.amount) || 0),
      })),
      entriesByType: byType,
    };
  }

  private async listEntriesForSession(sessionId: number) {
    const entries = await this.entryRepo.find({
      where: { sessionId },
      relations: ['product', 'supplier', 'partner'],
      order: { id: 'ASC' },
    });
    return entries.map((e) => ({
      id: e.id,
      sessionId: e.sessionId,
      type: e.type,
      productId: e.productId,
      product: e.product?.name ?? null,
      unit: e.unit ?? e.product?.unit ?? null,
      quantity: round2(Number(e.quantity)),
      supplier: e.supplier?.name ?? null,
      partner: e.partner?.name ?? null,
      notes: e.notes ?? null,
      createdAt: e.createdAt,
    }));
  }
}
