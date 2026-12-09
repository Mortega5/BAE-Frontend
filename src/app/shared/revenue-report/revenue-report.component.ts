import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-revenue-report',
    imports: [],
    templateUrl: './revenue-report.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './revenue-report.component.css'
})
export class RevenueReportComponent {
  @Input() node!: any;
}
