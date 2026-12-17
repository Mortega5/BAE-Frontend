import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Inventory page: the routed list of each kind (products, services, resources), which carries the tabs in its card. */
@Component({
    selector: 'app-product-inventory',
    templateUrl: './product-inventory.component.html',
    styleUrl: './product-inventory.component.css',
    imports: [RouterOutlet]
})
export class ProductInventoryComponent {}
