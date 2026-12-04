import { NgOptimizedImage } from '@angular/common';
import { TruncateValuePipe } from 'src/app/shared/pipes/truncate-value.pipe';
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { LOCALE_ID, NgModule, inject, provideAppInitializer } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { DynamicLocaleId } from './services/dynamic-locale-id';
import { LocaleService } from './services/locale.service';
import { LocaleDatePipe } from './shared/pipes/locale-date.pipe';
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { PickerComponent } from '@ctrl/ngx-emoji-mart';
import { FaIconComponent, FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { NgxFileDropModule } from 'ngx-file-drop';
import { MarkdownModule } from 'ngx-markdown';
import { MatomoInitializationMode, MatomoInitializerService, MatomoModule, MatomoRouterModule } from 'ngx-matomo-client';
import { CartCardComponent } from 'src/app/shared/cart-card/cart-card.component';
import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { ErrorMessageComponent } from 'src/app/shared/error-message/error-message.component';
import { appConfigFactory } from './app-config-factory';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { ChatbotWidgetComponent } from './chatbot-widget/chatbot-widget.component';
import { RequestInterceptor } from './interceptors/requests-interceptor';
import { AdminComponent } from './pages/admin/admin.component';
import { AnalyticsConfigComponent } from './pages/admin/analytics-config/analytics-config.component';
import { CategoriesComponent } from './pages/admin/categories/categories.component';
import { CreateCategoryComponent } from './pages/admin/categories/create-category/create-category.component';
import { UpdateCategoryComponent } from './pages/admin/categories/update-category/update-category.component';
import { EmailComponent } from './pages/admin/email/email.component';
import { FeaturesConfigComponent } from './pages/admin/features-config/features-config.component';
import { DefaultCatalogComponent } from './pages/admin/default-catalog/default-catalog.component';
import { SearchFiltersConfigComponent } from './pages/admin/search-filters-config/search-filters-config.component';
import { VerificationComponent } from './pages/admin/verification/verification.component';
import { CatalogsComponent } from "./pages/catalogs/catalogs.component";
import { BillingAddressComponent } from "./pages/checkout/billing-address/billing-address.component";
import { CheckoutComponent } from "./pages/checkout/checkout.component";
import { OrganizationDetailsComponent } from './pages/organization-details/organization-details.component';
import { ProductDetailsComponent } from "./pages/product-details/product-details.component";
import { CarouselComponent } from "./shared/carousel/carousel.component";
import { OfferPreviewModalComponent } from './shared/forms/offer/offer-preview-modal/offer-preview-modal.component';
import { InventoryProductsComponent } from './pages/product-inventory/inventory-items/inventory-products/inventory-products.component';
import { ProductInvDetailComponent } from './pages/product-inventory/inventory-items/product-inv-detail/product-inv-detail.component';
import { InventoryResourcesComponent } from './pages/product-inventory/inventory-resources/inventory-resources.component';
import { InventoryServicesComponent } from './pages/product-inventory/inventory-services/inventory-services.component';
import { ProductInventoryComponent } from "./pages/product-inventory/product-inventory.component";
import { SortDropdownComponent } from "./shared/sort-dropdown/sort-dropdown.component";
import { SegmentedToggleComponent } from "./shared/segmented-toggle/segmented-toggle.component";
import { OrderDetailsComponent } from "./shared/order-details/order-details.component";
import { InventoryTabsComponent } from "./pages/product-inventory/inventory-tabs/inventory-tabs.component";
import { SearchComponent } from "./pages/search/search.component";
import { SellerCatalogsComponent } from './pages/seller-offerings/offerings/seller-catalogs/seller-catalogs.component';
import { UpdateCatalogComponent } from './pages/seller-offerings/offerings/seller-catalogs/update-catalog/update-catalog.component';
import { OfferPageComponent } from './pages/seller-offerings/offerings/seller-offer/offer-page/offer-page.component';
import { SellerOfferComponent } from './pages/seller-offerings/offerings/seller-offer/seller-offer.component';
import { ServiceSpecDockComponent } from './pages/seller-offerings/offerings/seller-service-spec/spec-dock/service-spec-dock.component';
import { ResourceSpecActionsComponent } from './pages/seller-offerings/offerings/seller-resource-spec/spec-dock/resource-spec-actions.component';
import { ServiceSpecActionsComponent } from './pages/seller-offerings/offerings/seller-service-spec/spec-dock/service-spec-actions.component';
import { ResourceSpecDockComponent } from './pages/seller-offerings/offerings/seller-resource-spec/spec-dock/resource-spec-dock.component';
import { ProductSpecDockComponent } from './pages/seller-offerings/offerings/seller-product-spec/spec-dock/product-spec-dock.component';
import { OfferDockComponent } from './pages/seller-offerings/offerings/seller-offer/offer-dock/offer-dock.component';
import { ProductSpecActionsComponent } from './pages/seller-offerings/offerings/seller-product-spec/spec-dock/product-spec-actions.component';
import { OfferActionsComponent } from './pages/seller-offerings/offerings/seller-offer/offer-actions/offer-actions.component';
import { OfferDetailComponent } from './pages/seller-offerings/offerings/seller-offer/offer-detail/offer-detail.component';
import { BlueprintProductFormComponent } from './pages/seller-offerings/offerings/seller-product-spec/blueprint-product-form/blueprint-product-form.component';
import { SellerApiListComponent } from './pages/seller-offerings/offerings/seller-apis/seller-api-list/seller-api-list.component';
import { SellerSoftwareOfferListComponent } from './pages/seller-offerings/offerings/seller-software-offers/seller-software-offer-list/seller-software-offer-list.component';
import { SellerBlueprintListComponent } from './pages/seller-offerings/offerings/seller-blueprints/seller-blueprint-list/seller-blueprint-list.component';
import { SellerDatasetListComponent } from './pages/seller-offerings/offerings/seller-datasets/seller-dataset-list/seller-dataset-list.component';
import { SellerProductSpecComponent } from './pages/seller-offerings/offerings/seller-product-spec/seller-product-spec.component';
import { CreateCustomOfferComponent } from './pages/seller-offerings/offerings/seller-offer/create-custom-offer/create-custom-offer.component';
import { UpdateProductSpecComponent } from './pages/seller-offerings/offerings/seller-product-spec/update-product-spec/update-product-spec.component';
import { ResourceSpecFormComponent } from './pages/seller-offerings/offerings/seller-resource-spec/resource-spec-form/resource-spec-form.component';
import { CredentialsConfigSectionComponent } from './shared/forms/credentials-config/credentials-config-section.component';
import { ApiSourceComponent } from './pages/seller-offerings/offerings/seller-apis/api-source/api-source.component';
import { ServiceSpecFormComponent } from './pages/seller-offerings/offerings/seller-service-spec/service-spec-form/service-spec-form.component';
import { ServiceSpecsPickerComponent } from './shared/forms/service-specs-picker/service-specs-picker.component';
import { TableInputComponent } from './shared/forms/table-input/table-input.component';
import { TileCardComponent } from './shared/tile-card/tile-card.component';
import { SearchInputComponent } from './shared/search-input/search-input.component';
import { ViewToggleComponent } from './shared/view-toggle/view-toggle.component';
import { EmptyStateComponent } from './shared/empty-state/empty-state.component';
import { PaginatedTableComponent } from './shared/forms/paginated-table/paginated-table.component';
import { FilterBarComponent } from './shared/forms/filter-bar/filter-bar.component';
import { FilteredPaginatedTableComponent } from './shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { SellerResourceSpecComponent } from './pages/seller-offerings/offerings/seller-resource-spec/seller-resource-spec.component';
import { CreateUsageSpecComponent } from './pages/seller-offerings/offerings/seller-usage-spec/create-usage-spec/create-usage-spec.component';
import { SellerUsageSpecComponent } from './pages/seller-offerings/offerings/seller-usage-spec/seller-usage-spec.component';
import { UpdateUsageSpecComponent } from './pages/seller-offerings/offerings/seller-usage-spec/update-usage-spec/update-usage-spec.component';
import { SellerServiceSpecComponent } from './pages/seller-offerings/offerings/seller-service-spec/seller-service-spec.component';
import { DashboardComponent } from "./pages/dashboard/dashboard.component";
import { DashboardComingSoonComponent } from "./pages/dashboard/dashboard-coming-soon/dashboard-coming-soon.component";
import { DashboardOverviewComponent } from "./pages/dashboard/dashboard-overview/dashboard-overview.component";
import { SellerOverviewComponent } from "./pages/dashboard/seller-overview/seller-overview.component";
import { BuyerOverviewComponent } from "./pages/dashboard/buyer-overview/buyer-overview.component";
import { PendingOrdersCardComponent } from "./pages/dashboard/pending-orders-card/pending-orders-card.component";
import { BillingInfoComponent } from './pages/user-profile/profile-sections/billing-info/billing-info.component';
import { OrgInfoComponent } from './pages/user-profile/profile-sections/org-info/org-info.component';
import { ProfileGeneralComponent } from './pages/user-profile/profile-sections/profile-general/profile-general.component';
import { UserInfoComponent } from './pages/user-profile/profile-sections/user-info/user-info.component';
import { UserProfileComponent } from "./pages/user-profile/user-profile.component";
import { AppInitService } from './services/app-init.service';
import { GoogleTagManagerService } from './services/google-tag-manager.service';
import { ThemeAwareTranslateLoader } from './services/theme-aware-translate.loader';
import { ThemeService } from './services/theme.service';
import { BadgeComponent } from "./shared/badge/badge.component";
import { ContentCardComponent } from "./shared/content-card/content-card.component";
import { ModalComponent } from "./shared/modal/modal.component";
import { AccessInfoComponent } from "./shared/access-info/access-info.component";
import { InventoryItemDetailComponent } from "./pages/product-inventory/inventory-item-detail/inventory-item-detail.component";
import { BillingAccountFormComponent } from "./shared/billing-account-form/billing-account-form.component";
import { CardComponent } from "./shared/card/card.component";
import { CategoriesFilterComponent } from "./shared/categories-filter/categories-filter.component";
import { CategoriesPanelComponent } from "./shared/categories-panel/categories-panel.component";
import { CategoriesRecursionComponent } from "./shared/categories-recursion/categories-recursion.component";
import { CategoryItemComponent } from "./shared/category-item/category-item.component";
import { CharacteristicComponent } from "./shared/characteristic/characteristic.component";
import { CustomOfferComponent } from "./shared/forms/offer/custom-offer/custom-offer.component";
import { OfferComponent } from "./shared/forms/offer/offer.component";
import { LoadingSpinnerComponent } from './shared/loading-spinner/loading-spinner.component';
import { NotFoundStateComponent } from './shared/not-found-state/not-found-state.component';
import { NotificationComponent } from './shared/notification/notification.component';
import { OrganizationProfileNoticeComponent } from './shared/organization-profile-notice/organization-profile-notice.component';
import { PricePlanDrawerComponent } from "./shared/price-plan-drawer/price-plan-drawer.component";
import { RevenueReportComponent } from './shared/revenue-report/revenue-report.component';
import { SharedModule } from "./shared/shared.module";

// Función Factory requerida para crear el cargador con sus dependencias
export function createThemeAwareLoader(http: HttpClient, themeService: ThemeService) {
  return new ThemeAwareTranslateLoader(http, themeService);
}

import { AboutDomeComponent } from "src/app/pages/about-dome/about-dome.component";
import { ProviderRevenueSharingComponent } from "src/app/pages/user-profile/profile-sections/provider-revenue-sharing/provider-revenue-sharing.component";
import { DynamicFormComponent } from "src/app/shared/forms/dynamic-form/dynamic-form.component";
import { HelpIconComponent } from "src/app/shared/help-icon/help-icon.component";
import { DatasetFilePanelComponent, DatasetFileFormatComponent } from "./pages/seller-offerings/offerings/seller-datasets/dataset-file-panel/dataset-file-panel.component";
import { DatasetUploadProgressComponent } from "./pages/seller-offerings/offerings/seller-datasets/dataset-upload-progress/dataset-upload-progress.component";
import { ConfirmModalComponent } from "src/app/shared/confirm-modal/confirm-modal.component";
import { UnsavedChangesModalComponent } from "src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component";
import { ItemCardComponent } from "src/app/shared/item-card/item-card.component";
import { MarkdownTextareaComponent } from "src/app/shared/forms/markdown-textarea/markdown-textarea.component";
import { AttachmentUploadComponent } from "src/app/shared/forms/attachment-upload/attachment-upload.component";
import { RequestValidationModalComponent } from './pages/seller-offerings/offerings/seller-product-spec/update-product-spec/request-validation-modal/request-validation-modal.component';
import { CreateSoftwareComponent } from './pages/seller-offerings/offerings/seller-software/create-software/create-software.component';
import { SellerSoftware } from './pages/seller-offerings/offerings/seller-software/seller-software';
import { SoftwareCharacteristicsComponent } from './pages/seller-offerings/offerings/seller-software/software-characteristics/software-characteristics.component';
import { PackageDeploymentComponent } from './shared/forms/package-deployment/package-deployment';
import { SpecificationCharacteristicFormComponent } from './shared/forms/specification-characteristic/specification-characteristic-form.component';
import { CharacteristicsEditorComponent } from './shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicsStepComponent } from './pages/seller-offerings/offerings/seller-product-spec/characteristics-step/characteristics-step.component';
import { UpdateSoftwareComponent } from './pages/seller-offerings/offerings/seller-software/update-software/update-software.component';
import { StatusFieldComponent } from './shared/status-field/status-field.component';
import { StepperStepDirective } from './shared/stepper/stepper-step.directive';
import { StepperComponent } from './shared/stepper/stepper.component';

// The data of the locales the app has besides the default one (English): the names of the days and the months of the dates
registerLocaleData(localeEs);

@NgModule({
    declarations: [AppComponent],
    imports: [
        AlertComponent,
        RequestValidationModalComponent,
        CarouselComponent,
        TruncateValuePipe,
        BrowserModule,
        BrowserAnimationsModule,
        FontAwesomeModule,
        SharedModule,
        AppRoutingModule,
        NgOptimizedImage,
        FaIconComponent,
        FormsModule,
        ReactiveFormsModule,
        TableInputComponent,
        PaginatedTableComponent,
        FilterBarComponent,
        FilteredPaginatedTableComponent,
        TileCardComponent,
        InventoryTabsComponent,
        OrderDetailsComponent,
        SegmentedToggleComponent,
        SortDropdownComponent,
        SearchInputComponent,
        ViewToggleComponent,
        EmptyStateComponent,
        PickerComponent,
        NgxFileDropModule,
        ChatbotWidgetComponent,
        NotificationComponent,
        OrganizationProfileNoticeComponent,
        MarkdownModule.forRoot(),
        TranslateModule.forRoot({
            loader: {
                provide: TranslateLoader,
                useFactory: (createThemeAwareLoader),
                deps: [HttpClient, ThemeService]
            }
        }),
        CategoriesPanelComponent,
        MatomoModule.forRoot({
            mode: MatomoInitializationMode.AUTO_DEFERRED
        }),
        MatomoRouterModule,
        CharacteristicComponent,
        PricePlanDrawerComponent,
        RevenueReportComponent,
        OfferComponent,
        CustomOfferComponent,
        AboutDomeComponent,
        MarkdownTextareaComponent,
        DynamicFormComponent,
        HelpIconComponent,
        DatasetFilePanelComponent,
        DatasetFileFormatComponent,
        DatasetUploadProgressComponent,
        ConfirmModalComponent,
        UnsavedChangesModalComponent,
        ItemCardComponent,
        AttachmentUploadComponent,
        ProviderRevenueSharingComponent,
        CreateUsageSpecComponent,
        UpdateUsageSpecComponent,
        SellerUsageSpecComponent,
        SoftwareCharacteristicsComponent,
        PackageDeploymentComponent,
        SpecificationCharacteristicFormComponent,
        CharacteristicsEditorComponent,
        CharacteristicsStepComponent,
        BadgeComponent,
        OfferDetailComponent,
        OfferActionsComponent,
        ProductSpecActionsComponent,
        OfferDockComponent,
        ProductSpecDockComponent,
        ResourceSpecActionsComponent,
        ServiceSpecActionsComponent,
        ResourceSpecDockComponent,
        ServiceSpecDockComponent,
        ContentCardComponent,
        ModalComponent,
        AccessInfoComponent,
        LocaleDatePipe,
        StepperComponent,
        StepperStepDirective,
        StatusFieldComponent,
        LoadingSpinnerComponent,
        NotFoundStateComponent,
        BlueprintProductFormComponent,
        ResourceSpecFormComponent,
        ServiceSpecFormComponent,
        ServiceSpecsPickerComponent,
        ApiSourceComponent,
        CredentialsConfigSectionComponent,
        SearchComponent,
        CategoriesFilterComponent,
        CategoryItemComponent,
        CardComponent,
        //CartDrawerComponent,
        BillingAddressComponent,
        CheckoutComponent,
        ProductDetailsComponent,
        OfferPreviewModalComponent,
        CatalogsComponent,
        ProductInventoryComponent,
        BillingAccountFormComponent,
        UserProfileComponent,
        OrgInfoComponent,
        DashboardComponent,
        DashboardOverviewComponent,
        SellerOverviewComponent,
        BuyerOverviewComponent,
        PendingOrdersCardComponent,
        DashboardComingSoonComponent,
        InventoryProductsComponent,
        UserInfoComponent,
        BillingInfoComponent,
        ProfileGeneralComponent,
        SellerCatalogsComponent,
        SellerProductSpecComponent,
        SellerDatasetListComponent,
        SellerApiListComponent,
        SellerBlueprintListComponent,
        SellerSoftwareOfferListComponent,
        SellerServiceSpecComponent,
        SellerResourceSpecComponent,
        SellerOfferComponent,
        OfferPageComponent,
        CategoriesRecursionComponent,
        UpdateProductSpecComponent,
        CreateCustomOfferComponent,
        UpdateCatalogComponent,
        ErrorMessageComponent,
        CartCardComponent,
        AdminComponent,
        AnalyticsConfigComponent,
        CategoriesComponent,
        CreateCategoryComponent,
        UpdateCategoryComponent,
        VerificationComponent,
        EmailComponent,
        FeaturesConfigComponent,
        SearchFiltersConfigComponent,
        DefaultCatalogComponent,
        InventoryResourcesComponent,
        InventoryServicesComponent,
        ProductInvDetailComponent,
        InventoryItemDetailComponent,
        OrganizationDetailsComponent,
        SellerSoftware,
        CreateSoftwareComponent,
        UpdateSoftwareComponent,
    ],
    providers: [
        provideHttpClient(withInterceptorsFromDi()),
        AppInitService,
        provideAppInitializer(() => appConfigFactory(inject(AppInitService), inject(MatomoInitializerService), inject(GoogleTagManagerService))()),
        {
            provide: HTTP_INTERCEPTORS,
            useClass: RequestInterceptor,
            multi: true,
        },
        // Every date, number and currency pipe follows the language the user has chosen
        {
            provide: LOCALE_ID,
            useFactory: (locale: LocaleService) => new DynamicLocaleId(locale),
            deps: [LocaleService],
        }
    ],
    exports: [
        CategoriesRecursionComponent
    ],
    bootstrap: [AppComponent]
})
export class AppModule { }
