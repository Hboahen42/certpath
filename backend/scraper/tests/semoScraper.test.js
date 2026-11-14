const fs = require('fs');
const path = require('path');
const { expect } = require('playwright/test');

const subject = 'CY';

const filePath = path.join(__dirname, `../../data/semo_schedule_202720_${subject}.json`);


const courses = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

describe('Semo Scraper Data Validation', () =>{
    test('should return a non-empty array', () => {
        expect(Array.isArray(courses)).toBe(true);
        expect(courses.length).toBeGreaterThan(0);
    })

    test('each course should have required fields', () =>{
        courses.forEach(course => {
            expect(course.title.trim()).not.toBe('');
            expect(course.crn).toMatch(/^\d{5}$/);
            expect(course.courseCode).toMatch(/^[A-Z]{2} \d{3}$/);
            expect(course.section.trim()).not.toBe('');
            expect(Array.isArray(course.schedule)).toBe(true);
            expect(course.schedule.length).toBeGreaterThan(0);
        })
    })

    test('CRNs should be unique with a semester', ()=> {
        const crns = courses.map(course => course.crn);
        expect(new Set(crns).size).toBe(crns.length);
    });

    test('each meeting should contain valid information', () => {
        courses.forEach(course => {
            course.schedule.forEach(meeting => {
                expect(meeting.timeRange.trim()).not.toBe('');
                expect(meeting.location.trim()).not.toBe('');
                expect(meeting.dateRange).toMatch(/^[A-Za-z]{3} \d{1,2}, \d{4} - [A-Za-z]{3} \d{1,2}, \d{4}$/);
                expect(meeting.type.trim()).not.toBe('');
                expect(meeting.instructor.trim()).not.toBe('');
                expect(meeting.days).toMatch(/^[MTWRF]*$/);
            });
        });
    });


    test('each course should have valid credit hours', () => {
    courses.forEach(course => {
        expect(course.creditHours).not.toBeNull();
        expect(typeof course.creditHours).toBe('number');
        expect(Number.isFinite(course.creditHours)).toBe(true);
        expect(course.creditHours).toBeGreaterThanOrEqual(0);
    });
    });


    test('schedule meetings should have valid times', () => {
        const timePattern = /^(\d{1,2}):(\d{2}) (am|pm) - (\d{1,2}):(\d{2}) (am|pm)$/i

        function toMinutes(hour, minute, period) {
            return (Number(hour) % 12) * 60 + Number(minute) + (period.toLowerCase() === 'pm' ? 720 : 0);
        }

        courses.forEach(course => {
            course.schedule.forEach(meeting => {
                if (meeting.timeRange === 'TBA') return;

                const match = meeting.timeRange.match(timePattern);
                expect(match).not.toBeNull();

                if (!match) return;

                const start = toMinutes(match[1], match[2], match[3]);
                const end = toMinutes(match[4], match[5], match[6]);

                expect(Number(match[1])).toBeGreaterThanOrEqual(1);
                expect(Number(match[1])).toBeLessThanOrEqual(12);
                expect(Number(match[4])).toBeGreaterThanOrEqual(1);
                expect(Number(match[4])).toBeLessThanOrEqual(12);
                expect(Number(match[2])).toBeLessThan(60);
                expect(Number(match[5])).toBeLessThan(60);
                expect(end).toBeGreaterThan(start);
                expect(meeting.days.length).toBeGreaterThan(0);
            });
        });
    });

    test('all course records should belong to CS', () => {
        courses.forEach(course => {
            expect(course.courseCode.startsWith(`${subject} `)).toBe(true);
        });
    });
});