import { addDuration, diffIn, nowEpochSeconds, toDateTimeLocal } from './date-utils';

describe('date-utils', () => {
    describe('nowEpochSeconds', () => {
        it('should be the current time in whole seconds', () => {
            const before = Math.floor(Date.now() / 1000);
            const now = nowEpochSeconds();
            expect(Number.isInteger(now)).toBe(true);
            expect(now).toBeGreaterThanOrEqual(before);
            expect(now).toBeLessThanOrEqual(before + 1);
        });
    });

    describe('addDuration', () => {
        const from = new Date(2026, 0, 15, 10, 30);

        it('should add hours, days and weeks', () => {
            expect(addDuration(5, 'hours', from)).toEqual(new Date(2026, 0, 15, 15, 30));
            expect(addDuration(3, 'days', from)).toEqual(new Date(2026, 0, 18, 10, 30));
            expect(addDuration(2, 'weeks', from)).toEqual(new Date(2026, 0, 29, 10, 30));
        });

        it('should add months and years keeping the day', () => {
            expect(addDuration(2, 'months', from)).toEqual(new Date(2026, 2, 15, 10, 30));
            expect(addDuration(1, 'years', from)).toEqual(new Date(2027, 0, 15, 10, 30));
        });

        it('should clamp to the last day of a shorter month instead of spilling over', () => {
            expect(addDuration(1, 'months', new Date(2026, 0, 31))).toEqual(new Date(2026, 1, 28));
            expect(addDuration(1, 'years', new Date(2024, 1, 29))).toEqual(new Date(2025, 1, 28));
        });

        it('should cross year boundaries and accept negative amounts', () => {
            expect(addDuration(2, 'months', new Date(2026, 11, 10))).toEqual(new Date(2027, 1, 10));
            expect(addDuration(-1, 'months', new Date(2026, 0, 10))).toEqual(new Date(2025, 11, 10));
        });

        it('should not modify the date it starts from', () => {
            const start = new Date(2026, 0, 15);
            addDuration(1, 'days', start);
            expect(start).toEqual(new Date(2026, 0, 15));
        });

        it('should start from now by default', () => {
            expect(addDuration(1, 'days').getTime()).toBeGreaterThan(Date.now());
        });
    });

    describe('diffIn', () => {
        it('should count whole days and hours, truncated', () => {
            expect(diffIn('days', new Date('2026-01-01T00:00:00Z'), new Date('2026-01-31T00:00:00Z'))).toBe(30);
            expect(diffIn('days', new Date('2026-01-01T00:00:00Z'), new Date('2026-01-02T23:00:00Z'))).toBe(1);
            expect(diffIn('hours', new Date('2026-01-01T00:00:00Z'), new Date('2026-01-01T05:59:00Z'))).toBe(5);
        });

        it('should be negative when end is before start', () => {
            expect(diffIn('days', new Date('2026-01-31T00:00:00Z'), new Date('2026-01-01T00:00:00Z'))).toBe(-30);
        });

        it('should count whole calendar months', () => {
            expect(diffIn('months', new Date(2026, 0, 15), new Date(2026, 3, 15))).toBe(3);
            expect(diffIn('months', new Date(2026, 0, 15), new Date(2026, 3, 14))).toBe(2);
            expect(diffIn('months', new Date(2025, 11, 20), new Date(2026, 1, 20))).toBe(2);
            expect(diffIn('months', new Date(2026, 3, 15), new Date(2026, 0, 15))).toBe(-3);
        });
    });

    describe('toDateTimeLocal', () => {
        it('should format an ISO datetime in local time', () => {
            expect(toDateTimeLocal(new Date(2026, 4, 3, 9, 5).toISOString())).toBe('2026-05-03T09:05');
        });

        it('should read a bare date as local midnight', () => {
            expect(toDateTimeLocal('2026-05-03')).toBe('2026-05-03T00:00');
        });

        it('should return an empty string when it does not parse', () => {
            expect(toDateTimeLocal('not a date')).toBe('');
        });
    });
});
