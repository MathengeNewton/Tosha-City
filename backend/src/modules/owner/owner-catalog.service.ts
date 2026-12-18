import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Supplier } from '../suppliers/entities/supplier.entity';
import { Partner } from '../partners/entities/partner.entity';

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Read-only directory lists for the owner app (same master data as the web). */
@Injectable()
export class OwnerCatalogService {
  constructor(
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(Customer) private readonly customerRepo: Repository<Customer>,
    @InjectRepository(Supplier) private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(Partner) private readonly partnerRepo: Repository<Partner>,
  ) {}

  async listProducts() {
    const products = await this.productRepo.find({
      relations: ['parentProduct'],
      order: { name: 'ASC' },
    });
    const items = products.map((p) => ({
      id: p.id,
      name: p.name,
      unit: p.unit,
      defaultPrice: round2(Number(p.defaultPrice)),
      wholesalePrice: p.wholesalePrice != null ? round2(Number(p.wholesalePrice)) : null,
      category: p.category,
      segment: p.segment,
      saleMode: p.saleMode,
      isActive: p.isActive,
      parentProductId: p.parentProductId,
      parentProduct: p.parentProduct?.name ?? null,
    }));
    return {
      count: items.length,
      active: items.filter((p) => p.isActive).length,
      items,
    };
  }

  async listCustomers() {
    const customers = await this.customerRepo.find({ order: { name: 'ASC' } });
    const items = customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      type: c.type,
      isWholesale: c.isWholesale,
      creditEnabled: c.creditEnabled,
      creditLimit: c.creditLimit != null ? round2(Number(c.creditLimit)) : null,
      paymentTerms: c.paymentTerms,
      isActive: c.isActive,
    }));
    return {
      count: items.length,
      active: items.filter((c) => c.isActive).length,
      wholesale: items.filter((c) => c.isWholesale && c.isActive).length,
      credit: items.filter((c) => c.creditEnabled && c.isActive).length,
      items,
    };
  }

  async listSuppliers() {
    const suppliers = await this.supplierRepo.find({ order: { name: 'ASC' } });
    const items = suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      notes: s.notes,
      isActive: s.isActive,
    }));
    return {
      count: items.length,
      active: items.filter((s) => s.isActive).length,
      items,
    };
  }

  async listPartners() {
    const partners = await this.partnerRepo.find({ order: { name: 'ASC' } });
    const items = partners.map((p) => ({
      id: p.id,
      name: p.name,
      phone: p.phone,
      email: p.email,
      address: p.address,
      notes: p.notes,
      isActive: p.isActive,
    }));
    return {
      count: items.length,
      active: items.filter((p) => p.isActive).length,
      items,
    };
  }
}
