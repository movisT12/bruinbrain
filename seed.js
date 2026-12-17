import { createQuiz, bankCount } from './db.js';

const banks = [
{ title: 'Python Basics', subject: 'Python', author: 'BruinBrain Library', role: 'tutor', questions: [
  { text: 'Which keyword defines a function in Python?', options: ['func','def','function','lambda'], correct: 1, time: 20 },
  { text: 'What is the output of: len("Sheridan")', options: ['7','8','9','Error'], correct: 1, time: 20 },
  { text: 'Which data type is immutable?', options: ['list','dict','tuple','set'], correct: 2, time: 20 },
  { text: 'What does the % operator return?', options: ['Percentage','Quotient','Remainder','Power'], correct: 2, time: 20 },
  { text: 'How do you start a comment?', options: ['//','/*','#','--'], correct: 2, time: 15 },
  { text: 'What does range(3) produce?', options: ['1, 2, 3','0, 1, 2','0, 1, 2, 3','3'], correct: 1, time: 20 },
  { text: 'Which converts a string to an integer?', options: ['str()','int()','float()','num()'], correct: 1, time: 15 },
  { text: 'What is the result of 7 // 2?', options: ['3.5','3','4','1'], correct: 1, time: 20 } ] },

{ title: 'HTML Fundamentals', subject: 'HTML', author: 'BruinBrain Library', role: 'tutor', questions: [
  { text: 'What does HTML stand for?', options: ['HyperText Markup Language','HighText Machine Language','HyperTool Multi Language','Home Tool Markup Language'], correct: 0, time: 20 },
  { text: 'Which tag creates a hyperlink?', options: ['<link>','<a>','<href>','<url>'], correct: 1, time: 15 },
  { text: 'Which tag is the largest heading?', options: ['<h6>','<head>','<h1>','<heading>'], correct: 2, time: 15 },
  { text: 'Which attribute supplies alternative text for an image?', options: ['title','alt','src','desc'], correct: 1, time: 20 },
  { text: 'Which element creates an unordered list?', options: ['<ol>','<li>','<ul>','<list>'], correct: 2, time: 15 },
  { text: 'Where does the <title> element belong?', options: ['<body>','<head>','<footer>','<main>'], correct: 1, time: 20 },
  { text: 'Which input type creates a checkbox?', options: ['type="check"','type="box"','type="checkbox"','type="tick"'], correct: 2, time: 20 },
  { text: 'Which tag embeds a line break?', options: ['<br>','<lb>','<break>','<newline>'], correct: 0, time: 15 } ] },

{ title: 'CSS Essentials', subject: 'CSS', author: 'BruinBrain Library', role: 'tutor', questions: [
  { text: 'What does CSS stand for?', options: ['Computer Style Sheets','Cascading Style Sheets','Creative Style System','Coded Style Sheets'], correct: 1, time: 20 },
  { text: 'Which selector targets an element by id?', options: ['.name','#name','*name','@name'], correct: 1, time: 15 },
  { text: 'Which property changes text colour?', options: ['font-color','text-color','color','fgcolor'], correct: 2, time: 15 },
  { text: 'Which value makes an element a flex container?', options: ['display: flexbox','display: flex','position: flex','flex: on'], correct: 1, time: 20 },
  { text: 'Which property adds space INSIDE an element border?', options: ['margin','padding','spacing','gap'], correct: 1, time: 20 },
  { text: 'Which unit is relative to the root font size?', options: ['px','em','rem','pt'], correct: 2, time: 20 },
  { text: 'What does z-index control?', options: ['Zoom level','Stacking order','Opacity','Rotation'], correct: 1, time: 20 },
  { text: 'Which starts a media query?', options: ['@media','@screen','@query','@responsive'], correct: 0, time: 20 } ] },

{ title: 'JavaScript Basics', subject: 'JavaScript', author: 'BruinBrain Library', role: 'tutor', questions: [
  { text: 'Which keyword declares a block-scoped variable?', options: ['var','let','def','set'], correct: 1, time: 20 },
  { text: 'What does === compare?', options: ['Value only','Type only','Value and type','Reference only'], correct: 2, time: 20 },
  { text: 'Which method adds an item to the end of an array?', options: ['push()','pop()','shift()','append()'], correct: 0, time: 15 },
  { text: 'What does JSON stand for?', options: ['Java Source Object Notation','JavaScript Object Notation','Joined Object Network','JavaScript Online Node'], correct: 1, time: 20 },
  { text: 'What is the result of typeof []?', options: ['"array"','"object"','"list"','"undefined"'], correct: 1, time: 20 },
  { text: 'Which keyword waits for a Promise?', options: ['hold','await','yield','defer'], correct: 1, time: 20 },
  { text: 'Which method attaches an event handler?', options: ['onEvent()','addEventListener()','attachEvent()','bindEvent()'], correct: 1, time: 20 },
  { text: 'What does const prevent?', options: ['Object mutation','Reassignment of the binding','All changes','Hoisting'], correct: 1, time: 25 } ] },

{ title: 'SQL Fundamentals', subject: 'SQL', author: 'BruinBrain Library', role: 'tutor', questions: [
  { text: 'Which statement retrieves data?', options: ['GET','SELECT','FETCH','PULL'], correct: 1, time: 15 },
  { text: 'Which clause filters rows?', options: ['FILTER','HAVING','WHERE','LIMIT'], correct: 2, time: 20 },
  { text: 'Which JOIN keeps all rows from the left table?', options: ['INNER JOIN','LEFT JOIN','RIGHT JOIN','CROSS JOIN'], correct: 1, time: 25 },
  { text: 'What does a PRIMARY KEY guarantee?', options: ['Fast sorting','Unique, non-null values','Encrypted storage','Automatic backup'], correct: 1, time: 25 },
  { text: 'Which aggregate counts rows?', options: ['SUM()','TOTAL()','COUNT()','NUM()'], correct: 2, time: 15 },
  { text: 'Which clause groups rows for aggregation?', options: ['GROUP BY','ORDER BY','PARTITION','CLUSTER'], correct: 0, time: 20 },
  { text: 'Which statement removes a table entirely?', options: ['DELETE TABLE','REMOVE TABLE','DROP TABLE','CLEAR TABLE'], correct: 2, time: 20 },
  { text: 'What does NULL represent?', options: ['Zero','Empty string','Unknown or missing value','False'], correct: 2, time: 25 } ] },

{ title: 'Networking Basics', subject: 'Networking', author: 'BruinBrain Library', role: 'tutor', questions: [
  { text: 'How many layers are in the OSI model?', options: ['4','5','7','8'], correct: 2, time: 15 },
  { text: 'Which port does HTTPS use by default?', options: ['80','443','22','8080'], correct: 1, time: 15 },
  { text: 'What does DNS translate?', options: ['IP to MAC','Domain names to IP addresses','Ports to protocols','Binary to decimal'], correct: 1, time: 20 },
  { text: 'Which protocol guarantees ordered delivery?', options: ['UDP','TCP','ICMP','ARP'], correct: 1, time: 20 },
  { text: 'What does DHCP assign?', options: ['Domain names','IP addresses','MAC addresses','Subnet masks only'], correct: 1, time: 20 },
  { text: 'Which address is private?', options: ['8.8.8.8','192.168.1.1','1.1.1.1','172.15.0.1'], correct: 1, time: 25 },
  { text: 'How many bits are in an IPv4 address?', options: ['16','32','64','128'], correct: 1, time: 15 },
  { text: 'Which device forwards packets between networks?', options: ['Switch','Hub','Router','Repeater'], correct: 2, time: 20 } ] },
];

const polls = [
{ title: 'Class check-in (example poll)', subject: 'General', author: 'BruinBrain Library',
  role: 'prof', mode: 'quiz',
  settings: { useTimer: false, revealAnswer: false, studentResults: true },
  questions: [
  { text: 'How confident do you feel about this week\'s material?',
    options: ['Very confident','Mostly fine','Shaky','Lost'], correct: null, time: 30 },
  { text: 'Which topic should we spend more time on?',
    options: ['Loops','Functions','Lists','File I/O'], correct: null, time: 30 },
  { text: 'How was the pace of today\'s class?',
    options: ['Too slow','About right','A bit fast','Way too fast'], correct: null, time: 30 },
  { text: 'What would help you most before the test?',
    options: ['More examples','Practice problems','A review session','Written notes'], correct: null, time: 30 } ] },
];

if (bankCount() > 0) {
  console.log('Question banks already seeded — skipping.');
} else {
  banks.forEach(b => createQuiz({ ...b, mode: 'game' }, true));
  polls.forEach(p => createQuiz(p, true));
  const n = banks.reduce((s, b) => s + b.questions.length, 0)
          + polls.reduce((s, p) => s + p.questions.length, 0);
  console.log(`Seeded ${banks.length} question banks and ${polls.length} example poll (${n} questions).`);
}
