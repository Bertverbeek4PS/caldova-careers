import { describe, it, expect } from 'vitest';
import { filterJobs, formatPostedDate, getDepartments, getLocations, sortByNewest } from './jobs';
import type { Job } from '../types/job';

function makeJob(slug: string, postedDate: string): Job {
    return {
        slug,
        title: `Role ${slug}`,
        department: 'Technology',
        location: 'Remote',
        type: 'Full-time',
        remote: true,
        postedDate,
        summary: 'A role.',
    };
}

describe('sortByNewest', () => {
    it('orders jobs by posted date, newest first', () => {
        const jobs = [
            makeJob('a', '2027-01-01'),
            makeJob('b', '2027-03-15'),
            makeJob('c', '2027-02-10'),
        ];
        expect(sortByNewest(jobs).map((j) => j.slug)).toEqual(['b', 'c', 'a']);
    });

    it('does not mutate the input array', () => {
        const jobs = [makeJob('a', '2027-01-01'), makeJob('b', '2027-03-15')];
        const original = jobs.map((j) => j.slug);
        sortByNewest(jobs);
        expect(jobs.map((j) => j.slug)).toEqual(original);
    });
});

describe('formatPostedDate', () => {
    it('formats an ISO date as a readable string', () => {
        expect(formatPostedDate('2027-01-05')).toBe('January 5, 2027');
    });

    describe('job filters', () => {
        const jobs: Job[] = [
            { ...makeJob('a', '2027-03-01'), department: 'Technology', location: 'Remote' },
            { ...makeJob('b', '2027-02-01'), department: 'Finance', location: 'London' },
            { ...makeJob('c', '2027-01-01'), department: 'Technology', location: 'London' },
        ];

        it('derives sorted unique options, including from an empty collection', () => {
            expect(getDepartments(jobs)).toEqual(['Finance', 'Technology']);
            expect(getLocations(jobs)).toEqual(['London', 'Remote']);
            expect(getDepartments([])).toEqual([]);
            expect(getLocations([])).toEqual([]);
        });

        it('filters independently by department or location', () => {
            expect(filterJobs(jobs, 'Technology', '').map((job) => job.slug)).toEqual(['a', 'c']);
            expect(filterJobs(jobs, '', 'London').map((job) => job.slug)).toEqual(['b', 'c']);
        });

        it('combines selected filters with OR without duplicating matches', () => {
            expect(filterJobs(jobs, 'Technology', 'London').map((job) => job.slug)).toEqual(['a', 'b', 'c']);
            expect(filterJobs(jobs, 'Unknown', 'Remote').map((job) => job.slug)).toEqual(['a']);
        });

        it('returns all roles for a reset without changing the input', () => {
            const result = filterJobs(jobs, '', '');
            expect(result).toEqual(jobs);
            expect(result).not.toBe(jobs);
            expect(jobs.map((job) => job.slug)).toEqual(['a', 'b', 'c']);
        });

        it('returns no matches for unknown selections or an empty collection', () => {
            expect(filterJobs(jobs, 'Unknown', '')).toEqual([]);
            expect(filterJobs(jobs, '', 'Unknown')).toEqual([]);
            expect(filterJobs(jobs, 'Unknown', 'Unknown')).toEqual([]);
            expect(filterJobs([], '', '')).toEqual([]);
            expect(filterJobs([], 'Technology', 'London')).toEqual([]);
        });
    });

    it('returns the raw value when the date is unparseable', () => {
        expect(formatPostedDate('not-a-date')).toBe('not-a-date');
    });
});
