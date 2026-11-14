const fs = require('fs');
const path = require('path');
const { parseBannerHtml } = require('../semoScraper');

const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'semo_202720_CS.html'), 'utf8');
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'semo_schedule_202720_CS_baseline.json'), 'utf8'));
const courses = parseBannerHtml(fixture);
const byCrn = new Map(courses.map(course => [course.crn, course]));

describe('SEMO Banner parser, Spring 2027 CS source HTML', () => {
  test('extracts all 50 sections, without duplicate CRNs', () => {
    expect(courses).toHaveLength(50);
    expect(byCrn.size).toBe(50);
  });

  test('reads known credit values from their correct sections', () => {
    expect(byCrn.get('22920')).toMatchObject({ courseCode: 'CS 101', creditHours: 3 });
    expect(byCrn.get('22923')).toMatchObject({ courseCode: 'CS 495', creditHours: 1 });
    expect(byCrn.get('22965')).toMatchObject({ courseCode: 'CS 690', creditHours: 0 });
  });

  test('does not lose credit values, including legitimate zero-credit sections', () => {
    expect(courses.every(course => typeof course.creditHours === 'number' && Number.isFinite(course.creditHours))).toBe(true);
    const counts = courses.reduce((acc, course) => {
      acc[course.creditHours] = (acc[course.creditHours] || 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ 0: 1, 1: 1, 3: 48 });
  });

  test('extracts the known meeting schedule for CS 101 CRN 22920', () => {
    expect(byCrn.get('22920')).toMatchObject({
      title: 'Intro to Computer Program & AI',
      section: 'BX1',
      schedule: [
        { timeRange: '9:30 am - 10:45 am', days: 'R', location: 'Dempster Hall 026', instructor: 'Ethan S Chou (P)' },
        { timeRange: 'TBA', days: '', location: 'WEB', instructor: 'Ethan S Chou (P)' }
      ]
    });
  });

  test('preserves all previously captured section and meeting fields', () => {
    const parsedWithoutCredits = courses.map(({ creditHours, ...otherFields }) => otherFields);
    expect(parsedWithoutCredits).toEqual(baseline);
  });

  test('returns an empty array for a page without course sections', () => {
    expect(parseBannerHtml('<html><body>No sections found</body></html>')).toEqual([]);
  });
});
