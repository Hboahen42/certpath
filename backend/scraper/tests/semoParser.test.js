const fs = require('fs');
const path = require('path');
const { getSemoSchedule, parseBannerHtml } = require('../semoScraper');

const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'semo_202720_CS.html'), 'utf8');
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'semo_schedule_202720_CS_baseline.json'), 'utf8'));
const courses = parseBannerHtml(fixture);
const byCrn = new Map(courses.map(course => [course.crn, course]));

describe('SEMO Banner parser, Spring 2027 CS source HTML', () => {
  test('extracts all 50 sections, without duplicate CRNs', () => {
    expect(courses).toHaveLength(50);
    expect(byCrn.size).toBe(50);
  });

  test('keeps hyphenated thesis text in the title before parsing the CRN', () => {
    const parsed = parseBannerHtml(`
      <table>
        <tr><th class="ddtitle">Thesis - in Comm Disorders - 12345 - COMM 498 - 01</th></tr>
        <tr><td>3 Credits</td></tr>
      </table>
    `);

    expect(parsed[0]).toMatchObject({
      title: 'Thesis - in Comm Disorders',
      crn: '12345',
      courseCode: 'COMM 498',
      section: '01',
      creditHours: 3,
    });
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

  describe('SEMO schedule search', () => {
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    function createPage(subjectValues) {
      const termSelect = { selectOption: jest.fn().mockResolvedValue(undefined) };
      const subjectSelect = {
        locator: jest.fn().mockReturnValue({
          evaluateAll: jest.fn().mockResolvedValue(subjectValues)
        }),
        selectOption: jest.fn().mockResolvedValue(undefined)
      };
      const submitButton = { click: jest.fn().mockResolvedValue(undefined) };
      const searchButton = { click: jest.fn().mockResolvedValue(undefined) };
      const page = {
        goto: jest.fn().mockResolvedValue(undefined),
        getByRole: jest.fn((role, options) => {
          if (role === 'combobox') return termSelect;
          return options.name === 'Submit' ? submitButton : searchButton;
        }),
        getByLabel: jest.fn().mockReturnValue(subjectSelect),
        waitForLoadState: jest.fn().mockResolvedValue(undefined),
        content: jest.fn().mockResolvedValue('<html></html>')
      };

      return { page, termSelect, subjectSelect, searchButton };
    }

    test('selects every available subject and searches once', async () => {
      jest.useFakeTimers();
      jest.spyOn(Math, 'random').mockReturnValue(0);
      jest.spyOn(console, 'log').mockImplementation(() => {});
      const { page, termSelect, subjectSelect, searchButton } = createPage(['AB', 'CS', 'CY']);

      const result = getSemoSchedule(page, '202720');
      const assertion = expect(result).resolves.toEqual([]);
      await jest.runAllTimersAsync();

      await assertion;
      expect(termSelect.selectOption).toHaveBeenCalledWith('202720');
      expect(subjectSelect.selectOption).toHaveBeenCalledWith(['AB', 'CS', 'CY']);
      expect(searchButton.click).toHaveBeenCalledTimes(1);
    });

    test('reports an empty subject list rather than submitting an empty search', async () => {
      jest.useFakeTimers();
      jest.spyOn(Math, 'random').mockReturnValue(0);
      jest.spyOn(console, 'log').mockImplementation(() => {});
      const { page, subjectSelect, searchButton } = createPage([]);

      const result = getSemoSchedule(page, '202720');
      const assertion = expect(result).rejects.toThrow('No subjects found for term 202720.');
      await jest.runAllTimersAsync();

      await assertion;
      expect(subjectSelect.selectOption).not.toHaveBeenCalled();
      expect(searchButton.click).not.toHaveBeenCalled();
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
