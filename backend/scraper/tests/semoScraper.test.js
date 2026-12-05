const fs = require('fs');
const path = require('path');
const { expect } = require('playwright/test');

// The scraper now exports a whole term (every subject) per file.
const filePath = path.join(__dirname, '../../data/semo_schedule_202720_ALL.json');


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
            // Some sections (internships, independent study) have no meetings at all.
            expect(Array.isArray(course.schedule)).toBe(true);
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
                expect(meeting.days).toMatch(/^[UMTWRFS]*$/); // U = Sunday, S = Saturday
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

    test('the term covers many subjects, CS among them', () => {
        const subjects = new Set(courses.map(course => course.courseCode.split(' ')[0]));
        expect(subjects.size).toBeGreaterThan(10);
        expect(subjects.has('CS')).toBe(true);
    });

    test('most sections have at least one meeting', () => {
        const withMeetings = courses.filter(course => course.schedule.length > 0).length;
        expect(withMeetings / courses.length).toBeGreaterThan(0.95);
    });
});