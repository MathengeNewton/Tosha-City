import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Sale } from '../sales/entities/sale.entity';
import { SaleItem } from '../sales/entities/sale-item.entity';
import { StockEntry } from '../stock-entries/entities/stock-entry.entity';
import { StockEntryType } from '../stock-entries/entities/stock-entry.entity';
import { Product } from '../products/entities/product.entity';
import { StockShare, ShareDirection } from '../stock-share/entities/stock-share.entity';
import { ProductionRun } from '../production/entities/production-run.entity';
import { ReportFiltersDto } from './dto/report-filters.dto';
import { PaymentMethod, PaymentStatus } from '../sales/entities/payment.enums';

function sumPaymentsByMethod(sales: Sale[]) {
  let cash = 0;
  let mpesa = 0;
  let other = 0;
  let creditOutstanding = 0;
  for (const sale of sales) {
    const total = Number(sale.totalAmount || 0);
    let paid = 0;
    for (const payment of sale.payments ?? []) {
      const amount = Number(payment.amount || 0);
      paid += amount;
      if (payment.method === PaymentMethod.CASH) cash += amount;
      else if (payment.method === PaymentMethod.MPESA) mpesa += amount;
      else other += amount;
    }
    creditOutstanding += Math.max(0, total - paid);
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    cash: round2(cash),
    mpesa: round2(mpesa),
    other: round2(other),
    creditOutstanding: round2(creditOutstanding),
    totalReceived: round2(cash + mpesa + other),
  };
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Sale)
    private saleRepository: Repository<Sale>,
    @InjectRepository(SaleItem)
    private saleItemRepository: Repository<SaleItem>,
    @InjectRepository(StockEntry)
    private stockEntryRepository: Repository<StockEntry>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(StockShare)
    private stockShareRepository: Repository<StockShare>,
    @InjectRepository(ProductionRun)
    private productionRunRepository: Repository<ProductionRun>,
  ) {}

  async getSalesReport(filters: ReportFiltersDto) {
    const query = this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.branch', 'branch')
      .leftJoinAndSelect('sale.items', 'items')
      .leftJoinAndSelect('items.product', 'product')
      .leftJoinAndSelect('sale.payments', 'payments');

    if (filters.startDate && filters.endDate) {
      query.where('DATE(sale.soldAt) BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    } else if (filters.startDate) {
      query.where('DATE(sale.soldAt) >= :startDate', { startDate: filters.startDate });
    } else if (filters.endDate) {
      query.where('DATE(sale.soldAt) <= :endDate', { endDate: filters.endDate });
    }

    if (filters.productId) {
      query.andWhere('product.id = :productId', { productId: filters.productId });
    }

    if (filters.sessionId) {
      query.andWhere('sale.sessionId = :sessionId', { sessionId: filters.sessionId });
    }

    if (filters.branchId) {
      query.andWhere('sale.branchId = :branchId', { branchId: filters.branchId });
    }

    const sales = await query.orderBy('sale.soldAt', 'DESC').getMany();

    // Calculate totals
    const totalSales = sales.length;
    const totalRevenue = sales
      .filter((s) => s.paymentStatus === PaymentStatus.PAID)
      .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
    const unpaidAmount = sales
      .filter((s) => s.paymentStatus === PaymentStatus.PENDING)
      .reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);

    // Sales by product with price range breakdown
    const salesByProduct = {};
    const byBranch: Record<
      string,
      {
        branchId: number;
        totalSales: number;
        paidSales: number;
        unpaidSales: number;
        totalRevenue: number;
        unpaidAmount: number;
        quantity: number;
      }
    > = {};
    sales.forEach((sale) => {
      const branchName = sale.branch?.name || 'Unassigned';
      if (!byBranch[branchName]) {
        byBranch[branchName] = {
          branchId: sale.branchId,
          totalSales: 0,
          paidSales: 0,
          unpaidSales: 0,
          totalRevenue: 0,
          unpaidAmount: 0,
          quantity: 0,
        };
      }
      byBranch[branchName].totalSales += 1;
      if (sale.paymentStatus === PaymentStatus.PAID) {
        byBranch[branchName].paidSales += 1;
        byBranch[branchName].totalRevenue += Number(sale.totalAmount || 0);
      } else if (sale.paymentStatus === PaymentStatus.PENDING) {
        byBranch[branchName].unpaidSales += 1;
        byBranch[branchName].unpaidAmount += Number(sale.totalAmount || 0);
      }

      sale.items?.forEach((item) => {
        const productName = item.product?.name || 'Unknown';
        if (!salesByProduct[productName]) {
          salesByProduct[productName] = {
            productId: item.product?.id,
            quantity: 0,
            revenue: 0,
            priceRanges: {},
          };
        }
        const itemQuantity = Number(item.quantity || 0);
        const itemTotalPrice = itemQuantity * Number(item.unitPrice || 0);
        
        salesByProduct[productName].quantity += itemQuantity;
        byBranch[branchName].quantity += itemQuantity;
        if (sale.paymentStatus === PaymentStatus.PAID) {
          salesByProduct[productName].revenue += itemTotalPrice;
        }

        // Group by price ranges (200 KES increments: 1-200, 201-400, 401-600, etc.)
        let rangeKey;
        if (itemTotalPrice <= 0) {
          rangeKey = '0';
        } else if (itemTotalPrice <= 200) {
          rangeKey = '1-200';
        } else {
          // Calculate which 200-range bucket: 201-400, 401-600, etc.
          const rangeIndex = Math.floor((itemTotalPrice - 1) / 200);
          const rangeStart = rangeIndex * 200 + 1;
          const rangeEnd = (rangeIndex + 1) * 200;
          rangeKey = `${rangeStart}-${rangeEnd}`;
        }
        
        if (!salesByProduct[productName].priceRanges[rangeKey]) {
          salesByProduct[productName].priceRanges[rangeKey] = {
            count: 0,
            quantity: 0,
            revenue: 0,
          };
        }
        salesByProduct[productName].priceRanges[rangeKey].count += 1;
        salesByProduct[productName].priceRanges[rangeKey].quantity += itemQuantity;
        if (sale.paymentStatus === PaymentStatus.PAID) {
          salesByProduct[productName].priceRanges[rangeKey].revenue += itemTotalPrice;
        }
      });
    });

    const byMethod = sumPaymentsByMethod(sales);

    return {
      summary: {
        totalSales,
        totalRevenue,
        unpaidAmount,
        paidSales: sales.filter((s) => s.paymentStatus === PaymentStatus.PAID).length,
        unpaidSales: sales.filter((s) => s.paymentStatus === PaymentStatus.PENDING).length,
        cash: byMethod.cash,
        mpesa: byMethod.mpesa,
        other: byMethod.other,
        creditOutstanding: byMethod.creditOutstanding,
        totalReceived: byMethod.totalReceived,
      },
      byBranch: Object.entries(byBranch)
        .map(([branch, data]) => ({ branch, ...data }))
        .sort((a, b) => b.totalRevenue - a.totalRevenue),
      salesByProduct,
      sales: sales.map((s) => ({
        id: s.id,
        saleNumber: s.saleNumber,
        date: s.soldAt,
        totalAmount: s.totalAmount,
        paymentStatus: s.paymentStatus,
        items: s.items?.map((i) => ({
          product: i.product?.name,
          quantity: i.quantity,
          price: i.unitPrice,
        })),
      })),
    };
  }

  async getStockReport(filters: ReportFiltersDto) {
    const query = this.stockEntryRepository
      .createQueryBuilder('entry')
      .leftJoinAndSelect('entry.product', 'product')
      .leftJoinAndSelect('entry.session', 'session')
      .leftJoinAndSelect('session.branch', 'branch');

    if (filters.startDate && filters.endDate) {
      query.where('session.date BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    }

    if (filters.productId) {
      query.andWhere('entry.productId = :productId', { productId: filters.productId });
    }

    if (filters.sessionId) {
      query.andWhere('entry.sessionId = :sessionId', { sessionId: filters.sessionId });
    }

    if (filters.branchId) {
      query.andWhere('session.branchId = :branchId', { branchId: filters.branchId });
    }

    const entries = await query.orderBy('entry.recordedAt', 'DESC').getMany();

    // Get sales for the same date range to include sales by price and by kgs
    const salesQuery = this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.branch', 'branch')
      .leftJoinAndSelect('sale.items', 'items')
      .leftJoinAndSelect('items.product', 'product');

    if (filters.startDate && filters.endDate) {
      salesQuery.where('DATE(sale.soldAt) BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    }

    if (filters.sessionId) {
      salesQuery.andWhere('sale.sessionId = :sessionId', { sessionId: filters.sessionId });
    }

    if (filters.branchId) {
      salesQuery.andWhere('sale.branchId = :branchId', { branchId: filters.branchId });
    }

    const sales = await salesQuery.getMany();

    // Group by product and type
    const stockByProduct = {};
    const byBranch: Record<
      string,
      {
        branchId: number;
        opening: number;
        incoming: number;
        closing: number;
        wastage: number;
        productionUsage: number;
        salesByPrice: number;
        salesByKgs: number;
      }
    > = {};
    entries.forEach((entry) => {
      const productName = entry.product?.name || 'Unknown';
      const branchName = entry.session?.branch?.name || 'Unassigned';
      if (!stockByProduct[productName]) {
        stockByProduct[productName] = {
          productId: entry.product?.id,
          opening: 0,
          incoming: 0,
          closing: 0,
          wastage: 0,
          partnerShare: 0,
          productionUsage: 0,
          salesByPrice: 0,
          salesByKgs: 0,
        };
      }

      if (!byBranch[branchName]) {
        byBranch[branchName] = {
          branchId: entry.session?.branchId || 0,
          opening: 0,
          incoming: 0,
          closing: 0,
          wastage: 0,
          productionUsage: 0,
          salesByPrice: 0,
          salesByKgs: 0,
        };
      }

      switch (entry.type) {
        case StockEntryType.OPENING:
          stockByProduct[productName].opening += entry.quantity;
          byBranch[branchName].opening += Number(entry.quantity || 0);
          break;
        case StockEntryType.INCOMING:
          stockByProduct[productName].incoming += entry.quantity;
          byBranch[branchName].incoming += Number(entry.quantity || 0);
          break;
        case StockEntryType.CLOSING:
          stockByProduct[productName].closing += entry.quantity;
          byBranch[branchName].closing += Number(entry.quantity || 0);
          break;
        case StockEntryType.WASTAGE:
          stockByProduct[productName].wastage += entry.quantity;
          byBranch[branchName].wastage += Number(entry.quantity || 0);
          break;
        case StockEntryType.PARTNER_SHARE:
          stockByProduct[productName].partnerShare += entry.quantity;
          break;
        case StockEntryType.PRODUCTION_USAGE:
          stockByProduct[productName].productionUsage += entry.quantity;
          byBranch[branchName].productionUsage += Number(entry.quantity || 0);
          break;
      }
    });

    // Add sales data by product
    sales.forEach((sale) => {
      if (sale.items && sale.items.length > 0) {
        sale.items.forEach((item) => {
          const productName = item.product?.name || 'Unknown';
          const branchName = sale.branch?.name || 'Unassigned';
          if (!stockByProduct[productName]) {
            stockByProduct[productName] = {
              productId: item.product?.id,
              opening: 0,
              incoming: 0,
              closing: 0,
              wastage: 0,
              partnerShare: 0,
              productionUsage: 0,
              salesByPrice: 0,
              salesByKgs: 0,
            };
          }
          if (!byBranch[branchName]) {
            byBranch[branchName] = {
              branchId: sale.branchId || 0,
              opening: 0,
              incoming: 0,
              closing: 0,
              wastage: 0,
              productionUsage: 0,
              salesByPrice: 0,
              salesByKgs: 0,
            };
          }
          const quantity = parseFloat(item.quantity?.toString() || '0');
          const totalPrice = parseFloat(item.totalPrice?.toString() || '0');
          stockByProduct[productName].salesByPrice += totalPrice;
          stockByProduct[productName].salesByKgs += quantity;
          byBranch[branchName].salesByPrice += totalPrice;
          byBranch[branchName].salesByKgs += quantity;
        });
      }
    });

    // Calculate totals
    let totalSalesByPrice = 0;
    let totalSalesByKgs = 0;
    Object.values(stockByProduct).forEach((product: any) => {
      totalSalesByPrice += product.salesByPrice || 0;
      totalSalesByKgs += product.salesByKgs || 0;
    });

    return {
      stockByProduct,
      byBranch: Object.entries(byBranch)
        .map(([branch, data]) => ({ branch, ...data }))
        .sort((a, b) => b.salesByPrice - a.salesByPrice),
      summary: {
        totalSalesByPrice,
        totalSalesByKgs,
      },
      entries: entries.map((e) => ({
        id: e.id,
        product: e.product?.name,
        type: e.type,
        quantity: e.quantity,
        unit: e.unit,
        date: e.recordedAt,
        notes: e.notes,
      })),
    };
  }

  async getWastageReport(filters: ReportFiltersDto) {
    const query = this.stockEntryRepository
      .createQueryBuilder('entry')
      .leftJoinAndSelect('entry.product', 'product')
      .leftJoinAndSelect('entry.session', 'session')
      .where('entry.type = :type', { type: StockEntryType.WASTAGE });

    if (filters.startDate && filters.endDate) {
      query.andWhere('session.date BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    }

    if (filters.productId) {
      query.andWhere('entry.productId = :productId', { productId: filters.productId });
    }

    if (filters.branchId) {
      query.andWhere('session.branchId = :branchId', { branchId: filters.branchId });
    }

    const wastageEntries = await query
      .orderBy('session.date', 'DESC')
      .addOrderBy('entry.recordedAt', 'DESC')
      .getMany();

    // Group by product
    const wastageByProduct = {};
    let totalWastage = 0;

    wastageEntries.forEach((entry) => {
      const productName = entry.product?.name || 'Unknown';
      if (!wastageByProduct[productName]) {
        wastageByProduct[productName] = {
          productId: entry.product?.id,
          quantity: 0,
          entries: [],
        };
      }
      wastageByProduct[productName].quantity += entry.quantity;
      totalWastage += entry.quantity;
      wastageByProduct[productName].entries.push({
        id: entry.id,
        quantity: entry.quantity,
        unit: entry.unit,
        date: entry.session?.date ?? entry.recordedAt,
        recordedAt: entry.recordedAt,
        notes: entry.notes,
        photoUrl: entry.photoUrl,
      });
    });

    return {
      summary: {
        totalWastage,
        totalEntries: wastageEntries.length,
        productsAffected: Object.keys(wastageByProduct).length,
      },
      wastageByProduct,
      entries: wastageEntries.map((e) => ({
        id: e.id,
        product: e.product?.name,
        quantity: e.quantity,
        unit: e.unit,
        date: e.session?.date ?? e.recordedAt,
        recordedAt: e.recordedAt,
        notes: e.notes,
        photoUrl: e.photoUrl,
      })),
    };
  }

  async getStockShareReport(filters: ReportFiltersDto) {
    const query = this.stockShareRepository
      .createQueryBuilder('share')
      .leftJoinAndSelect('share.partner', 'partner')
      .leftJoinAndSelect('share.product', 'product')
      .leftJoinAndSelect('share.session', 'session')
      .leftJoinAndSelect('share.recordedBy', 'recordedBy')
      .orderBy('share.recordedAt', 'DESC');

    if (filters.startDate && filters.endDate) {
      query.andWhere('DATE(share.recordedAt) BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    } else if (filters.startDate) {
      query.andWhere('DATE(share.recordedAt) >= :startDate', { startDate: filters.startDate });
    } else if (filters.endDate) {
      query.andWhere('DATE(share.recordedAt) <= :endDate', { endDate: filters.endDate });
    }

    if (filters.partnerId) {
      query.andWhere('share.partnerId = :partnerId', { partnerId: filters.partnerId });
    }

    if (filters.sessionId) {
      query.andWhere('share.sessionId = :sessionId', { sessionId: filters.sessionId });
    }

    if (filters.branchId) {
      query.andWhere('session.branchId = :branchId', { branchId: filters.branchId });
    }

    const shares = await query.getMany();

    const isIncoming = (s: StockShare) => s.direction === ShareDirection.INCOMING;
    const totalQuantity = shares.reduce((sum, s) => sum + Number(s.quantity), 0);
    const totalOutgoing = shares.filter((s) => !isIncoming(s)).reduce((sum, s) => sum + Number(s.quantity), 0);
    const totalIncoming = shares.filter(isIncoming).reduce((sum, s) => sum + Number(s.quantity), 0);
    const byPartner: Record<
      string,
      {
        partnerId: number;
        quantity: number;
        outgoingQuantity: number;
        incomingQuantity: number;
        entries: number;
        paid: number;
        unpaid: number;
      }
    > = {};
    const byProduct: Record<
      string,
      { productId: number; quantity: number; outgoingQuantity: number; incomingQuantity: number; entries: number }
    > = {};

    shares.forEach((s) => {
      const qty = Number(s.quantity);
      const partnerName = s.partner?.name || 'Unknown';
      if (!byPartner[partnerName]) {
        byPartner[partnerName] = {
          partnerId: s.partnerId,
          quantity: 0,
          outgoingQuantity: 0,
          incomingQuantity: 0,
          entries: 0,
          paid: 0,
          unpaid: 0,
        };
      }
      byPartner[partnerName].quantity += qty;
      if (isIncoming(s)) byPartner[partnerName].incomingQuantity += qty;
      else byPartner[partnerName].outgoingQuantity += qty;
      byPartner[partnerName].entries += 1;
      if (s.paid) byPartner[partnerName].paid += 1;
      else byPartner[partnerName].unpaid += 1;

      const productName = s.product?.name || 'Unknown';
      if (!byProduct[productName]) {
        byProduct[productName] = {
          productId: s.productId,
          quantity: 0,
          outgoingQuantity: 0,
          incomingQuantity: 0,
          entries: 0,
        };
      }
      byProduct[productName].quantity += qty;
      if (isIncoming(s)) byProduct[productName].incomingQuantity += qty;
      else byProduct[productName].outgoingQuantity += qty;
      byProduct[productName].entries += 1;
    });

    return {
      summary: {
        totalQuantity,
        totalOutgoing,
        totalIncoming,
        totalEntries: shares.length,
        partnersCount: Object.keys(byPartner).length,
        productsCount: Object.keys(byProduct).length,
      },
      byPartner: Object.entries(byPartner).map(([name, data]) => ({ partner: name, ...data })),
      byProduct: Object.entries(byProduct).map(([name, data]) => ({ product: name, ...data })),
      entries: shares.map((s) => ({
        id: s.id,
        direction: s.direction,
        partner: s.partner?.name,
        product: s.product?.name,
        quantity: s.quantity,
        unit: s.unit,
        recordedAt: s.recordedAt,
        paid: s.paid,
        paidAt: s.paidAt,
        notes: s.notes,
        sessionDate: s.session?.date,
      })),
    };
  }

  async getProductionReport(filters: ReportFiltersDto) {
    const query = this.productionRunRepository
      .createQueryBuilder('run')
      .leftJoinAndSelect('run.branch', 'branch')
      .leftJoinAndSelect('run.session', 'session')
      .leftJoinAndSelect('run.recipe', 'recipe')
      .leftJoinAndSelect('run.finishedProduct', 'finishedProduct')
      .leftJoinAndSelect('run.recordedBy', 'recordedBy')
      .leftJoinAndSelect('run.ingredients', 'ingredients')
      .leftJoinAndSelect('ingredients.product', 'ingredientProduct')
      .orderBy('run.recordedAt', 'DESC');

    if (filters.startDate && filters.endDate) {
      query.andWhere('DATE(run.recordedAt) BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    } else if (filters.startDate) {
      query.andWhere('DATE(run.recordedAt) >= :startDate', { startDate: filters.startDate });
    } else if (filters.endDate) {
      query.andWhere('DATE(run.recordedAt) <= :endDate', { endDate: filters.endDate });
    }

    if (filters.branchId) {
      query.andWhere('run.branchId = :branchId', { branchId: filters.branchId });
    }

    if (filters.sessionId) {
      query.andWhere('run.sessionId = :sessionId', { sessionId: filters.sessionId });
    }

    if (filters.productId) {
      query.andWhere('run.finishedProductId = :productId', { productId: filters.productId });
    }

    const runs = await query.getMany();

    const soldQuantities = new Map<string, number>();
    const soldQuantityMeta = new Map<
      string,
      { branchId: number; branchName: string; productId: number; productName: string }
    >();
    for (const run of runs) {
      const key = `${run.branchId}:${run.sessionId}:${run.finishedProductId}`;
      if (!soldQuantities.has(key)) {
        const soldResult = await this.saleItemRepository
          .createQueryBuilder('item')
          .select('COALESCE(SUM(item.quantity), 0)', 'total')
          .innerJoin('item.sale', 'sale')
          .where('sale.sessionId = :sessionId', { sessionId: run.sessionId })
          .andWhere('sale.branchId = :branchId', { branchId: run.branchId })
          .andWhere('item.productId = :productId', { productId: run.finishedProductId })
          .getRawOne();
        soldQuantities.set(key, Number(soldResult?.total || 0));
        soldQuantityMeta.set(key, {
          branchId: run.branchId,
          branchName: run.branch?.name || 'Unknown',
          productId: run.finishedProductId,
          productName: run.finishedProduct?.name || 'Unknown',
        });
      }
    }

    const byProduct: Record<string, { productId: number; output: number; sold: number; wastage: number; remaining: number }> = {};
    const byRecipe: Record<string, { recipeId: number; runs: number; output: number; wastage: number }> = {};
    const byBranch: Record<
      string,
      {
        branchId: number;
        runs: number;
        expectedOutput: number;
        output: number;
        sold: number;
        wastage: number;
        remaining: number;
      }
    > = {};

    let totalOutput = 0;
    let totalWastage = 0;
    let totalSold = 0;
    let totalExpectedOutput = 0;

    const entries = runs.map((run) => {
      const sold = soldQuantities.get(`${run.branchId}:${run.sessionId}:${run.finishedProductId}`) || 0;
      const remaining = Number(run.actualOutputQuantity) - Number(run.wastedQuantity || 0) - sold;
      const branchName = run.branch?.name || 'Unknown';

      totalOutput += Number(run.actualOutputQuantity || 0);
      totalWastage += Number(run.wastedQuantity || 0);
      totalExpectedOutput += Number(run.expectedOutputQuantity || 0);

      const productName = run.finishedProduct?.name || 'Unknown';
      if (!byProduct[productName]) {
        byProduct[productName] = { productId: run.finishedProductId, output: 0, sold: 0, wastage: 0, remaining: 0 };
      }
      byProduct[productName].output += Number(run.actualOutputQuantity || 0);
      byProduct[productName].wastage += Number(run.wastedQuantity || 0);
      byProduct[productName].remaining += Number(run.actualOutputQuantity || 0) - Number(run.wastedQuantity || 0);

      const recipeName = run.recipe?.name || 'Unknown';
      if (!byRecipe[recipeName]) {
        byRecipe[recipeName] = { recipeId: run.recipeId, runs: 0, output: 0, wastage: 0 };
      }
      byRecipe[recipeName].runs += 1;
      byRecipe[recipeName].output += Number(run.actualOutputQuantity || 0);
      byRecipe[recipeName].wastage += Number(run.wastedQuantity || 0);

      if (!byBranch[branchName]) {
        byBranch[branchName] = {
          branchId: run.branchId,
          runs: 0,
          expectedOutput: 0,
          output: 0,
          sold: 0,
          wastage: 0,
          remaining: 0,
        };
      }
      byBranch[branchName].runs += 1;
      byBranch[branchName].expectedOutput += Number(run.expectedOutputQuantity || 0);
      byBranch[branchName].output += Number(run.actualOutputQuantity || 0);
      byBranch[branchName].wastage += Number(run.wastedQuantity || 0);
      byBranch[branchName].remaining += Number(run.actualOutputQuantity || 0) - Number(run.wastedQuantity || 0);

      return {
        id: run.id,
        branch: branchName,
        sessionDate: run.session?.date,
        recipe: run.recipe?.name,
        finishedProduct: run.finishedProduct?.name,
        expectedOutputQuantity: run.expectedOutputQuantity,
        actualOutputQuantity: run.actualOutputQuantity,
        wastedQuantity: run.wastedQuantity,
        soldQuantity: sold,
        remainingQuantity: remaining,
        recordedAt: run.recordedAt,
        notes: run.notes,
      };
    });

    soldQuantities.forEach((sold, key) => {
      totalSold += sold;
      const meta = soldQuantityMeta.get(key);
      const productId = meta?.productId || 0;
      const productName = meta?.productName || 'Unknown';
      const branchName = meta?.branchName || 'Unknown';
      if (!byProduct[productName]) {
        byProduct[productName] = { productId, output: 0, sold: 0, wastage: 0, remaining: 0 };
      }
      byProduct[productName].sold += sold;
      byProduct[productName].remaining -= sold;

      if (!byBranch[branchName]) {
        byBranch[branchName] = {
          branchId: meta?.branchId || 0,
          runs: 0,
          expectedOutput: 0,
          output: 0,
          sold: 0,
          wastage: 0,
          remaining: 0,
        };
      }
      byBranch[branchName].sold += sold;
      byBranch[branchName].remaining -= sold;
    });

    const branchRows = Object.entries(byBranch)
      .map(([branch, data]) => {
        const productivity = data.expectedOutput > 0 ? (data.output / data.expectedOutput) * 100 : 0;
        const sellThrough = data.output > 0 ? (data.sold / data.output) * 100 : 0;
        const wastageRate = data.output > 0 ? (data.wastage / data.output) * 100 : 0;

        return {
          branch,
          ...data,
          productivity: Number(productivity.toFixed(2)),
          sellThrough: Number(sellThrough.toFixed(2)),
          wastageRate: Number(wastageRate.toFixed(2)),
        };
      })
      .sort((a, b) => b.output - a.output);

    return {
      summary: {
        totalRuns: runs.length,
        totalExpectedOutput,
        totalOutput,
        totalWastage,
        totalSold,
        totalRemaining: totalOutput - totalWastage - totalSold,
        productivity: totalExpectedOutput > 0 ? Number(((totalOutput / totalExpectedOutput) * 100).toFixed(2)) : 0,
        sellThrough: totalOutput > 0 ? Number(((totalSold / totalOutput) * 100).toFixed(2)) : 0,
        wastageRate: totalOutput > 0 ? Number(((totalWastage / totalOutput) * 100).toFixed(2)) : 0,
      },
      byBranch: branchRows,
      byProduct: Object.entries(byProduct).map(([product, data]) => ({ product, ...data })),
      byRecipe: Object.entries(byRecipe).map(([recipe, data]) => ({ recipe, ...data })),
      entries,
    };
  }

  async getWeeklyComparison() {
    const today = new Date();
    const currentWeekStart = new Date(today);
    currentWeekStart.setDate(today.getDate() - today.getDay()); // Start of week (Sunday)
    currentWeekStart.setHours(0, 0, 0, 0);

    const currentWeekEnd = new Date(currentWeekStart);
    currentWeekEnd.setDate(currentWeekStart.getDate() + 6);
    currentWeekEnd.setHours(23, 59, 59, 999);

    const lastWeekStart = new Date(currentWeekStart);
    lastWeekStart.setDate(currentWeekStart.getDate() - 7);

    const lastWeekEnd = new Date(currentWeekStart);
    lastWeekEnd.setDate(currentWeekStart.getDate() - 1);
    lastWeekEnd.setHours(23, 59, 59, 999);

    // Current week sales
    const currentWeekSales = await this.saleRepository
      .createQueryBuilder('sale')
      .where('sale.soldAt BETWEEN :start AND :end', {
        start: currentWeekStart,
        end: currentWeekEnd,
      })
      .andWhere('sale.paymentStatus = :status', { status: PaymentStatus.PAID })
      .getMany();

    // Last week sales
    const lastWeekSales = await this.saleRepository
      .createQueryBuilder('sale')
      .where('sale.soldAt BETWEEN :start AND :end', {
        start: lastWeekStart,
        end: lastWeekEnd,
      })
      .andWhere('sale.paymentStatus = :status', { status: PaymentStatus.PAID })
      .getMany();

    const currentWeekRevenue = currentWeekSales.reduce(
      (sum, s) => sum + Number(s.totalAmount || 0),
      0,
    );
    const lastWeekRevenue = lastWeekSales.reduce(
      (sum, s) => sum + Number(s.totalAmount || 0),
      0,
    );

    const revenueChange = lastWeekRevenue > 0 
      ? ((currentWeekRevenue - lastWeekRevenue) / lastWeekRevenue) * 100 
      : 0;

    return {
      currentWeek: {
        startDate: currentWeekStart.toISOString().split('T')[0],
        endDate: currentWeekEnd.toISOString().split('T')[0],
        totalSales: currentWeekSales.length,
        totalRevenue: currentWeekRevenue,
      },
      lastWeek: {
        startDate: lastWeekStart.toISOString().split('T')[0],
        endDate: lastWeekEnd.toISOString().split('T')[0],
        totalSales: lastWeekSales.length,
        totalRevenue: lastWeekRevenue,
      },
      comparison: {
        revenueChange: parseFloat(revenueChange.toFixed(2)),
        salesChange: lastWeekSales.length > 0
          ? parseFloat((((currentWeekSales.length - lastWeekSales.length) / lastWeekSales.length) * 100).toFixed(2))
          : 0,
      },
    };
  }

  async getDailySummary(date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const nextDate = new Date(targetDate);
    nextDate.setDate(targetDate.getDate() + 1);

    // Sales for the day
    const sales = await this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.items', 'items')
      .leftJoinAndSelect('items.product', 'product')
      .leftJoinAndSelect('sale.payments', 'payments')
      .where('sale.soldAt >= :start AND sale.soldAt < :end', {
        start: targetDate,
        end: nextDate,
      })
      .getMany();

    // Stock entries for the day
    const stockEntries = await this.stockEntryRepository
      .createQueryBuilder('entry')
      .leftJoinAndSelect('entry.product', 'product')
      .where('entry.recordedAt >= :start AND entry.recordedAt < :end', {
        start: targetDate,
        end: nextDate,
      })
      .getMany();

    const paidSales = sales.filter((s) => s.paymentStatus === PaymentStatus.PAID);
    const totalRevenue = paidSales.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);

    // Calculate sales by price (total revenue) and by kgs (total quantity)
    let totalQuantity = 0;
    let totalRevenueByPrice = 0;
    
    sales.forEach((sale) => {
      if (sale.items && sale.items.length > 0) {
        sale.items.forEach((item) => {
          const quantity = parseFloat(item.quantity?.toString() || '0');
          const totalPrice = parseFloat(item.totalPrice?.toString() || '0');
          totalQuantity += quantity;
          totalRevenueByPrice += totalPrice;
        });
      }
    });

    // Calculate sales by product (by price and by kgs)
    const salesByProduct = {};
    sales.forEach((sale) => {
      if (sale.items && sale.items.length > 0) {
        sale.items.forEach((item) => {
          const productName = item.product?.name || 'Unknown';
          if (!salesByProduct[productName]) {
            salesByProduct[productName] = {
              revenue: 0,
              quantity: 0,
            };
          }
          salesByProduct[productName].revenue += parseFloat(item.totalPrice?.toString() || '0');
          salesByProduct[productName].quantity += parseFloat(item.quantity?.toString() || '0');
        });
      }
    });

    const byMethod = sumPaymentsByMethod(sales);

    return {
      date: targetDate.toISOString().split('T')[0],
      sales: {
        total: sales.length,
        paid: paidSales.length,
        unpaid: sales.length - paidSales.length,
        revenue: totalRevenue,
        totalByPrice: totalRevenueByPrice,
        totalByKgs: totalQuantity,
        byProduct: salesByProduct,
        cash: byMethod.cash,
        mpesa: byMethod.mpesa,
        other: byMethod.other,
        creditOutstanding: byMethod.creditOutstanding,
        totalReceived: byMethod.totalReceived,
      },
      stock: {
        entries: stockEntries.length,
        opening: stockEntries.filter((e) => e.type === StockEntryType.OPENING).length,
        incoming: stockEntries.filter((e) => e.type === StockEntryType.INCOMING).length,
        closing: stockEntries.filter((e) => e.type === StockEntryType.CLOSING).length,
        wastage: stockEntries.filter((e) => e.type === StockEntryType.WASTAGE).length,
        partnerShare: stockEntries.filter((e) => e.type === StockEntryType.PARTNER_SHARE).length,
      },
    };
  }
}

