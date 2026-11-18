import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './database/prisma.module.js';
import { AdminUsersModule } from './modules/admin-users/admin-users.module.js';
import { ArtApprovalsModule } from './modules/art-approvals/art-approvals.module.js';
import { ArtFilesModule } from './modules/art-files/art-files.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { DesignTemplatesModule } from './modules/design-templates/design-templates.module.js';
import { ImportJobsModule } from './modules/import-jobs/import-jobs.module.js';
import { ItemCustomizationsModule } from './modules/item-customizations/item-customizations.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { OrderItemsModule } from './modules/order-items/order-items.module.js';
import { OrderStatusHistoryModule } from './modules/order-status-history/order-status-history.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ProductImagesModule } from './modules/product-images/product-images.module.js';
import { ProductVariantsModule } from './modules/product-variants/product-variants.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { ShippingZonesModule } from './modules/shipping-zones/shipping-zones.module.js';

@Module({
  imports: [
    PrismaModule,
    AdminUsersModule,
    ArtApprovalsModule,
    ArtFilesModule,
    CategoriesModule,
    CustomersModule,
    DesignTemplatesModule,
    ImportJobsModule,
    ItemCustomizationsModule,
    NotificationsModule,
    OrderItemsModule,
    OrderStatusHistoryModule,
    OrdersModule,
    PaymentsModule,
    ProductImagesModule,
    ProductVariantsModule,
    ProductsModule,
    ShippingZonesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
