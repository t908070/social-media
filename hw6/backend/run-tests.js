const Jasmine = require('jasmine');
const { JUnitXmlReporter } = require('jasmine-reporters');
const path = require('path');

const jasmine = new Jasmine();
jasmine.loadConfigFile(path.join(__dirname, 'jasmine.json'));

// Add JUnit XML reporter
const junitReporter = new JUnitXmlReporter({
    savePath: __dirname,
    filePrefix: 'junit-report',
    consolidateAll: true,
    consolidate: true,
    useDotNotation: true,
    useFullTestName: true
});

jasmine.addReporter(junitReporter);

// Run tests
jasmine.execute();

