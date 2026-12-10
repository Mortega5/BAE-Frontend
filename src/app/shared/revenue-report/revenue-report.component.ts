import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

/** One line of the revenue report: a label with its text (a link when it has one) and the lines indented under it. */
export interface RevenueNode {
  label?: string;
  text?: string;
  link?: string;
  items?: RevenueNode[];
}

@Component({
    selector: 'app-revenue-report',
    imports: [],
    templateUrl: './revenue-report.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './revenue-report.component.css'
})
export class RevenueReportComponent {
  @Input() node!: RevenueNode;
}
