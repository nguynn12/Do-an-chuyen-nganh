import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {transformWithOxc} from 'vite';
import {getCourseCohortOptions, getPowerBiCohortValues} from './src/utils/cohorts.js';
import {buildClassReportFilters, syncClassReportPage} from './src/utils/classReportFilters.js';
import {buildStudentListCsv, filterQuizDates, matchesAttendanceStatus, matchesStudent, normalizeSearch} from './src/utils/classDetails.js';
const require=createRequire(import.meta.url),{parse}=require('@babel/parser');
const icon=()=>null;
async function load(file,name,overrides={}) {
 let source=fs.readFileSync(file,'utf8');const ast=parse(source,{sourceType:'module',plugins:['jsx']});
 const context={React,...React,useNavigate:()=>()=>{},...overrides};
 const imports=ast.program.body.filter(node=>node.type==='ImportDeclaration');
 for(const declaration of imports)for(const specifier of declaration.specifiers) if(!(specifier.local.name in context))context[specifier.local.name]=icon;
 for(const declaration of imports.reverse())source=source.slice(0,declaration.start)+source.slice(declaration.end);
 source=source.replace('export default ','');
 const output=await transformWithOxc(source,file,{jsx:{runtime:'classic',development:false}});
 return vm.runInNewContext(output.code+`;${name}`,context);
}
let checks=0;
const check=value=>{assert.ok(value);checks++;};
const Radar=await load('../SinhVien/src/components/StudentCompetencyRadar.jsx','StudentCompetencyRadar');
const StudentOverviewCourses=await load('../SinhVien/src/components/StudentOverviewCourses.jsx','StudentOverviewCourses',{
 Link:({children})=>React.createElement('a',null,children),
 useLocation:()=>({hash:''}),
 useSearchParams:()=>[new URLSearchParams(),()=>{}],
});
const Overview=await load('../SinhVien/src/pages/StudentOverview.jsx','StudentOverview',{StudentCompetencyRadar:Radar,StudentOverviewCourses});
const summary={student:{fullName:'Test Student',username:'sv2310002'},kpis:{totalAssignments:1,submittedAssignments:0,averageGrade:0,averagePercentage:0,attendanceRate:0,punctualityScore:0}};
let html=renderToStaticMarkup(React.createElement(Overview,{summary,courses:[{id:1,name:'No score',averageGrade:null,progress:0},{id:2,name:'Zero score',averageGrade:0,progress:0}],onNavigateToCourse(){},onNavigateToTab(){}}));
check(html.includes('<small>Điểm TB</small><strong>—</strong>'));check(html.includes('0/10'));check(!html.includes('7.0/10'));check(!html.includes('7/10'));check(!html.includes('100<!-- -->%'));check(!html.includes('85%'));
html=renderToStaticMarkup(React.createElement(Radar,{summary:{kpis:{}},onNavigateToAnalytics(){}}));
check(html.includes('Chưa có đủ dữ liệu học tập'));check(!html.includes('Hồ sơ học tập an toàn'));check(!html.includes('205.2'));check(!html.includes('85%'));
const Welcome=await load('src/components/overview/WelcomeCard.jsx','WelcomeCard',{SummaryCard:({label,value})=>React.createElement('div',null,label,value)});
html=renderToStaticMarkup(React.createElement(Welcome,{teacher:{fullName:'Test'},stats:{totalCourses:0,totalStudents:0,pendingGrading:0,unreadSupportRequests:0,unreadMessages:3}}));
check(!html.includes('Niên khóa:'));check(html.includes('3 Thông báo'));
const Stats=await load('src/components/courses/CourseStats.jsx','CourseStats');
html=renderToStaticMarkup(React.createElement(Stats,{courses:[{attendance:null}]}));check(html.includes('—'));
html=renderToStaticMarkup(React.createElement(Stats,{courses:[{attendance:0}]}));check(html.includes('0%'));
const options=getCourseCohortOptions([{cohort:'ALL'},{cohort:'K49'},{Cohort:'CTK48'},{cohort:'CTK49'},{cohort:'Other'}]);
assert.deepEqual(options.map(({value,label})=>[value,label]),[['ALL','Tất cả khóa'],['K49','CTK49'],['K48','CTK48']]);
assert.deepEqual(getPowerBiCohortValues('CTK49'),['K49','CTK49']);
assert.deepEqual(getPowerBiCohortValues('K48'),['K48','CTK48']);
assert.deepEqual(getPowerBiCohortValues('ALL'),[]);
let mockState;
const readCohortFilter=await load('src/hooks/useCourseCohortFilter.js','useCourseCohortFilter',{
 useState:()=>[mockState.shift(),()=>{}],useEffect:()=>{},getCourseCohortOptions,
});
mockState=[null,null];
assert.equal(readCohortFilter(undefined).cohort,'ALL');
const ctk47Rows = [{cohort:'K47', studentCount:10}];
mockState=[{courseId:12901, options:getCourseCohortOptions(ctk47Rows), rows:ctk47Rows}, null];
const defaultClassScope = readCohortFilter(12901);
check(defaultClassScope.cohort === 'ALL' && defaultClassScope.options[0].label === 'Tất cả khóa');
check(defaultClassScope.rows[0].studentCount === 10 && !defaultClassScope.loading);
mockState=[{courseId:12940,options},{courseId:12940,cohort:'K49'}];
assert.equal(readCohortFilter(12940).cohort,'K49');
mockState=[{courseId:12940,options},{courseId:12940,cohort:'K49'}];
const switched=readCohortFilter(11796);
assert.equal(switched.cohort,'ALL');
assert.equal(switched.options.length,1);
checks+=8;

const quiz = {studentId: 7, itemId: 10, day: '2026-03-21'};
const answer = {studentId: 7, itemId: 10, finishedAt: Date.parse('2026-03-19T17:30:00Z') / 1000};
check(filterQuizDates([quiz], [answer], '2026-03-20', '2026-03-20', false).quiz.length === 0);
check(filterQuizDates([quiz], [answer], '2026-03-21', '2026-03-21', false).topics.length === 1);
const knowledge = filterQuizDates([quiz], [answer], '2026-03-20', '2026-03-20', true);
check(knowledge.quiz[0]?.day === '2026-03-20' && knowledge.topics[0] === answer);
check(filterQuizDates([quiz], [answer], '2026-03-21', '2026-03-21', true).quiz.length === 0);
const sessions = [{itemId: 1}, {itemId: 2}];
const marks = new Map([[1, 'absent'], [2, 'present']]);
check(matchesAttendanceStatus(sessions, marks, 'absent', 'any'));
check(!matchesAttendanceStatus(sessions, marks, 'absent', 'all'));
const student = {studentCode: '25123', fullName: 'Đặng Văn An', email: 'private@example.test'};
check(matchesStudent(student, normalizeSearch('  dang van  ')));
check(matchesStudent(student, normalizeSearch('25123')));
const csv = buildStudentListCsv([{...student, fullName: '=SUM(1,2) "An"'}]);
check(csv.startsWith('\uFEFF"MSSV","Họ và tên"'));
check(csv.includes('"25123","\'=SUM(1,2) ""An"""'));
check(!csv.includes(student.email));
const detailsPath = 'src/components/class-management/ClassDetails.jsx';
const matrix = await load(detailsPath, 'AttendanceMatrix', {matchesAttendanceStatus, matchesStudent, normalizeSearch});
const roster = [{id: 7, fullName: 'Sinh viên được lọc'}, {id: 8, fullName: 'Sinh viên còn lại'}];
html = renderToStaticMarkup(React.createElement(matrix, {
  students: roster, items: ['1', '2'], status: 'absent', onFilter() {},
  records: [
    {studentId: 7, itemId: 1, title: 'Buổi đã chọn 1', day: '2026-03-20', status: 'absent'},
    {studentId: 7, itemId: 2, title: 'Buổi đã chọn 2', day: '2026-03-21', status: 'present'},
    {studentId: 8, itemId: 3, title: 'Buổi bên ngoài', day: '2026-03-22', status: 'absent'},
  ],
}));
check(html.includes('Sinh viên được lọc') && !html.includes('Sinh viên còn lại'));
check(html.includes('Tất cả buổi đã chọn') && !html.includes('Buổi bên ngoài</th>'));
const records = await load(detailsPath, 'Records', {matchesStudent, normalizeSearch});
html = renderToStaticMarkup(React.createElement(records, {
  tab: 'quiz', byCompletion: true, students: roster, topic: 'Mạng máy tính',
  details: {
    quiz: [{...quiz, title: 'Quiz mẫu', status: 'done'}, {...quiz, studentId: 8, title: 'Quiz mẫu', status: 'done'}],
    topics: [{...answer, topic: 'Mạng máy tính', correct: 0}],
  },
}));
check(html.includes('Ngày hoàn tất') && html.includes('Sinh viên được lọc') && !html.includes('Sinh viên còn lại'));

const sharedFilters = buildClassReportFilters('assignments', '', {
  item: '25491', from: '2026-03-20', to: '2026-03-21', status: 'overdue',
}).filters;
check(sharedFilters[0].target.column === 'Web_Deadline_Key' && sharedFilters[0].conditions[1].value === 20260321);
check(sharedFilters[1].target.column === 'Web_Assignment_ID' && sharedFilters[1].values[0] === 25491);
check(sharedFilters[2].target.column === 'Web_Status' && sharedFilters[2].values[0] === 'overdue');
const dates = {from: '2026-03-20', to: '2026-03-20', item: '31357'};
const completion = buildClassReportFilters('quiz', 'KNOWLEDGE_GAP', dates).filters[0];
const deadline = buildClassReportFilters('quiz', 'QUIZ', dates).filters[0];
check(completion.target.column === 'Attempt_Finish' && completion.conditions[1].value === '2026-03-21T00:00:00.000Z');
check(deadline.target.column === 'Time_Close' && deadline.conditions[0].value === Date.parse('2026-03-19T17:00:00Z') / 1000);
check(Boolean(buildClassReportFilters('quiz', 'QUIZ', {status: 'unfinished'}).notice));
const attendance = buildClassReportFilters('attendance', '', {items: ['10', '20'], status: 'absent', attendanceStudents: ['sv25123']}).filters;
check(attendance[0].values.join(',') === '10,20' && attendance[1].target.column === 'Username');
check(buildClassReportFilters('attendance', '', {status: 'absent', attendanceStudents: []}).filters[0].values[0] === -1);
const builtInFilter = {...sharedFilters[2], values: ['graded']};
const otherFilter = {target: {table: 'custom', column: 'field'}, values: [5]};
let pageFilters = [otherFilter, builtInFilter];
const page = {getFilters: async () => pageFilters, setFilters: async values => {pageFilters = values;}};
const applied = await syncClassReportPage(page, sharedFilters, undefined);
assert.deepEqual(pageFilters, [otherFilter, ...sharedFilters]); checks++;
await syncClassReportPage(page, [], applied);
assert.deepEqual(pageFilters, [otherFilter, builtInFilter]); checks++;
const rejectedPage = {getFilters: async () => [builtInFilter], setFilters: async () => {}};
await assert.rejects(syncClassReportPage(rejectedPage, sharedFilters, undefined), /did not confirm/); checks++;

const paginationStudents = Array.from({length: 23}, (_, index) => ({
  id: index + 1,
  fullName: `Sinh viên phân trang #${index + 1}`,
  username: `sv${index + 1}`,
}));
const paginationSelection = [];
const StudentTableFixture = ({students}) => React.createElement('table', null,
  React.createElement('tbody', null, students.map(entry => React.createElement(
    'tr', {key: entry.id}, React.createElement('td', null, entry.fullName),
  ))));
const studentPageProps = {candidates: paginationStudents, selected: paginationSelection};
const StudentResults = await load(detailsPath, 'StudentResults', {StudentTable: StudentTableFixture});
html = renderToStaticMarkup(React.createElement(StudentResults, studentPageProps));
check((html.match(/<tr>/g) ?? []).length === 10);
check(html.includes('1–10 / 23 sinh viên') && html.includes('aria-label="Phân trang danh sách sinh viên"'));
const LaterStudentResults = await load(detailsPath, 'StudentResults', {
  StudentTable: StudentTableFixture,
  useState() {
    return [{candidates: paginationStudents, selected: paginationSelection, details: undefined, page: 3}, () => {}];
  },
});
html = renderToStaticMarkup(React.createElement(LaterStudentResults, studentPageProps));
check((html.match(/<tr>/g) ?? []).length === 3 && html.includes('21–23 / 23 sinh viên'));
html = renderToStaticMarkup(React.createElement(LaterStudentResults, {
  ...studentPageProps, candidates: paginationStudents.slice(0, 12),
}));
check((html.match(/<tr>/g) ?? []).length === 10 && html.includes('1–10 / 12 sinh viên'));

const reportProps = {
  students: [{id: 7, username: 'sv25123', fullName: 'Sinh viên có báo cáo'}],
  renderStudentReport: entry => React.createElement('div', {'data-report': 'student-360'}, entry.username),
};
const StudentReport = await load(detailsPath, 'StudentReportSection');
html = renderToStaticMarkup(React.createElement(StudentReport, reportProps));
check(html.includes('Power BI · Sinh viên 360') && html.includes('Chọn sinh viên để mở báo cáo'));
check(!html.includes('data-report="student-360"'));
const ChosenStudentReport = await load(detailsPath, 'StudentReportSection', {useState: () => ['7', () => {}]});
html = renderToStaticMarkup(React.createElement(ChosenStudentReport, reportProps));
check(html.includes('data-report="student-360">sv25123'));
console.log(`PASS ${checks} UI rendering and class filter assertions.`);
