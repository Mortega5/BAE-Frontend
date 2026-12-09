
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';

/** Card around the routed page. The menu lives in the dashboard shell, which mounts these routes. */
@Component({
    selector: 'app-product-orders',
    imports: [RouterModule],
    templateUrl: './product-orders.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './product-orders.component.css'
})
export class ProductOrdersComponent {}
