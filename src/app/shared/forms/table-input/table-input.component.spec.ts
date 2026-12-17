import { Component, TemplateRef, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';
import { TableColumn } from 'src/app/models/table-column.model';
import { TableInputComponent } from './table-input.component';

@Component({
    imports: [TableInputComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <ng-template #cell let-row><button type="button" class="in-cell">{{ row.name }}</button></ng-template>
    <app-table-input [columns]="columns" [items]="items" [selectable]="false" [clickable]="true" (rowClick)="clicked.push($event)"></app-table-input>
  `
})
class HostComponent {
    @ViewChild('cell', { static: true })
    cell?: TemplateRef<{
        $implicit: any;
    }>;
    items = [{ name: 'first' }];
    clicked: any[] = [];
    actions = true;
    columns: TableColumn[] = [
        { header: 'Name', getValue: (item: any) => item.name },
        { header: 'More actions', type: 'template', getTemplate: () => this.cell },
        { header: 'Detail', type: 'template', dataColumn: true, getTemplate: () => this.cell },
    ];
}

describe('TableInputComponent template columns', () => {
    let fixture: ComponentFixture<HostComponent>;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideTranslateService(), provideRouter([])], imports: [HostComponent] });
        fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
    });

    const cells = () => fixture.debugElement.queryAll(By.css('tbody td'));

    it('draws the cell with the template the column gives, with the row', () => {
        expect(cells()[1].nativeElement.textContent).toContain('first');
        expect(cells()[2].nativeElement.textContent).toContain('first');
    });

    it('follows a page that adds, replaces and removes rows of the same array', () => {
        const rows = () => fixture.debugElement.queryAll(By.css('tbody tr')).map(row => row.nativeElement.textContent);
        const items = fixture.componentInstance.items;
        // Mutating the array in place doesn't mark the (zoneless) host dirty, as a page event would: do it so ngDoCheck runs
        const refresh = () => {
            fixture.componentRef.changeDetectorRef.markForCheck();
            fixture.detectChanges();
        };

        items.push({ name: 'second' });
        refresh();
        expect(rows().length).toBe(2);

        items[0] = { name: 'changed' };
        refresh();
        expect(rows()[0]).toContain('changed');

        items.splice(0, 1);
        refresh();
        expect(rows().length).toBe(1);
        expect(rows()[0]).toContain('second');
    });

    it('keeps the header of a column of actions for the screen readers only', () => {
        const headers = fixture.debugElement.queryAll(By.css('thead th'));
        expect(headers[1].query(By.css('.sr-only'))?.nativeElement.textContent).toContain('More actions');
        expect(headers[2].query(By.css('.sr-only'))).toBeNull();
        expect(headers[2].nativeElement.textContent).toContain('Detail');
    });

    it('does not select the row for a click in a column of actions', () => {
        cells()[1].query(By.css('.in-cell')).nativeElement.click();
        expect(fixture.componentInstance.clicked).toEqual([]);
    });

    it('does not select the row either when the click takes what was clicked out of the page, as choosing an item of a menu that closes does', () => {
        const inCell: HTMLElement = cells()[1].query(By.css('.in-cell')).nativeElement;
        // A listener that runs before the row's: the menu closes and its item leaves the page
        inCell.addEventListener('click', () => inCell.remove());

        inCell.click();

        expect(inCell.isConnected).toBe(false);
        expect(fixture.componentInstance.clicked).toEqual([]);
    });

    it('selects the row for a click in a column of data, or anywhere else in the row', () => {
        cells()[2].query(By.css('.in-cell')).nativeElement.click();
        cells()[0].nativeElement.click();
        expect(fixture.componentInstance.clicked.length).toBe(2);
    });
});

describe('TableInputComponent size', () => {
    const create = (size?: 'md' | 'xs') => {
        TestBed.configureTestingModule({ providers: [provideTranslateService(), provideRouter([])], imports: [TableInputComponent] });
        const fixture = TestBed.createComponent(TableInputComponent);
        fixture.componentRef.setInput('columns', [{ header: 'Name', getValue: (item: any) => item.name }]);
        fixture.componentRef.setInput('items', [{ name: 'first' }]);
        fixture.componentRef.setInput('selectable', false);
        if (size)
            fixture.componentRef.setInput('size', size);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    };

    it('has the padding it always had unless it is asked to be xs', () => {
        const element = create();

        expect(element.querySelector('tbody td')!.classList).toContain('py-4');
        expect(element.querySelector('tbody td')!.classList).toContain('px-6');
        expect(element.querySelector('thead th')!.classList).toContain('py-3');
    });

    it('is compact with xs: less padding in the header and in the cells', () => {
        const element = create('xs');

        expect(element.querySelector('tbody td')!.classList).toContain('py-2');
        expect(element.querySelector('tbody td')!.classList).toContain('px-3');
        expect(element.querySelector('tbody td')!.classList).not.toContain('py-4');
        expect(element.querySelector('thead th')!.classList).toContain('py-2');
    });
});

