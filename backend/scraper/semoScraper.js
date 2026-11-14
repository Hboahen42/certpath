const { chromium } = require('playwright');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

// Wait a random amount of time between min and max milliseconds
function randomDelay(min = 2000, max = 5000) {
    const ms = Math.floor(Math.random() * (max - min + 1)) + min;
    console.log(`Waiting ${(ms / 1000).toFixed(1)}s...`);
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function getSemoSchedule(page, termCode = '202720', subject = 'CS') {
    console.log(`Fetching ${subject} for term: ${termCode}...`);

    try {
        await page.goto('https://banssb.semo.edu/prod/bwckschd.p_disp_dyn_sched');
        await randomDelay();
        await page.getByRole('combobox').selectOption(termCode);
        await page.getByRole('button', { name: 'Submit' }).click();
        await page.waitForLoadState('networkidle');

        await randomDelay();
        await page.getByLabel('Subject:').selectOption(subject);
        await page.getByRole('button', { name: 'Class Search' }).click();
        await page.waitForLoadState('networkidle');

        const html = await page.content();
        return parseBannerHtml(html);

    } catch (error) {
        console.error(`Error fetching ${subject} for term ${termCode}:`, error);
    }
}

async function scrapeSubjects(termCode, subjects) {
    console.log('Launching browser...');
    const browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();

    // Saved to backend/data/ (next to this folder) wherever the script is run from; the importer reads them there.
    const dataFolder = path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataFolder)) {
        fs.mkdirSync(dataFolder, { recursive: true });
        console.log(`Created folder: ${dataFolder}`);
    }

    try {
        // Scrape one subject at a time, pausing between each
        for (let i = 0; i < subjects.length; i++) {
            const subject = subjects[i];
            const data = await getSemoSchedule(page, termCode, subject);

            if (data) {
                console.log(`Successfully scraped ${data.length} classes for subject ${subject}.`);
                const outputFile = path.join(dataFolder, `semo_schedule_${termCode}_${subject}.json`);
                fs.writeFileSync(outputFile, JSON.stringify(data, null, 2));
                console.log(`Saved data to ${outputFile}`);
            }

            if (i < subjects.length - 1) {
                await randomDelay(5000, 10000);
            }
        }
    } finally {
        await context.close();
        await browser.close();
    }
}

function parseBannerHtml(html) {
    const $ = cheerio.load(html);
    const classes = [];

    $('th.ddtitle').each((index, element) => {
        const titleText = $(element).text().trim();

        const titleParts = titleText.split(' - ');
        if (titleParts.length < 4) return;

        const courseInfo = {
            title: titleParts[0],
            crn: titleParts[1],
            courseCode: titleParts[2],
            section: titleParts[3],
            creditHours: null,
            schedule: []
        };

        const detailRow = $(element).closest('tr').next('tr');

        const detailsText = detailRow.clone();
        detailsText.find('table').remove();

        const creditsMatch = detailsText.text().match(/(\d+(?:\.\d+)?)\s+Credits?\b/i);

        courseInfo.creditHours = creditsMatch ? Number(creditsMatch[1]) : null;

        const datadisplaytable = detailRow.find('table.datadisplaytable');

        if (datadisplaytable.length > 0) {
            // Loop through each row in the nested class schedule data table
            datadisplaytable.find('tr').each((i, row) => {
                const cells = $(row).find('td.dddefault');
                if (cells.length > 0){
                    courseInfo.schedule.push({
                        timeRange: $(cells[1]).text().trim(),
                        days: $(cells[2]).text().trim(),
                        location: $(cells[3]).text().trim(),
                        dateRange: $(cells[4]).text().trim(),
                        type: $(cells[5]).text().trim(),
                        instructor: $(cells[6]).text().trim().replace(/\s+/g, ' ')
                    });
                }
            });
        }

        classes.push(courseInfo);

    });
    return classes;
}


if (require.main === module) {
    const termCode = '202720';
    const subjects = ['CS', 'CY', 'BA', 'CH'];
    scrapeSubjects(termCode, subjects)
    .then(() => console.log('Done.'))
    .catch(error => {
        console.error(error);
        process.exitCode = 1;
    });
}

module.exports = {
    parseBannerHtml,
    getSemoSchedule,
    scrapeSubjects
};

