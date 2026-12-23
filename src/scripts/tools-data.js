// What the tools keyboard knows: every tool, and which of them each project was really built with.
// `short` is the name printed on the keycap when the full one is too long.
export const GROUPS = {
  lang: { name: 'Languages', color: '#f6d860' },
  front: { name: 'Frontend', color: '#a9cde3' },
  back: { name: 'Backend and database', color: '#efa988' },
  daily: { name: 'Everyday tools', color: '#a9cdb2' },
  learn: { name: 'Currently learning', color: '#efe3c9' },
};

const tool = (id, group, name, about, short = name) => ({ id, group, name, about, short });

// In keyboard order: left to right, row by row (the last slot of the first row is the knob).
export const TOOLS = [
  tool('cplusplus', 'lang', 'C++', 'A fast, compiled language.'),
  tool('javascript', 'lang', 'JavaScript', 'The language of the web, front and back.'),
  tool('python', 'lang', 'Python', 'Good for data and text.'),
  tool('java', 'lang', 'Java', 'A typed language for larger back ends.'),
  tool('git', 'daily', 'Git', 'Keeps every version of the code.'),
  tool('github', 'daily', 'GitHub', 'Where my code and pull requests live.'),

  tool('html5', 'front', 'HTML5', 'The structure of every page.'),
  tool('css3', 'front', 'CSS3', 'Layout, colour and motion.'),
  tool('react', 'front', 'React', 'Interfaces built from small pieces.'),
  tool('tailwindcss', 'front', 'Tailwind CSS', 'Styling written right in the markup.', 'Tailwind'),
  tool('vscode', 'daily', 'VS Code', 'The editor I write in.'),
  tool('postman', 'daily', 'Postman', 'Sends test requests to an API.'),
  tool('insomnia', 'daily', 'Insomnia', 'A lighter way to test an API.'),

  tool('nodejs', 'back', 'Node.js', 'JavaScript on the server.'),
  tool('express', 'back', 'Express.js', 'Routes and APIs for Node.js.', 'Express'),
  tool('mongodb', 'back', 'MongoDB', 'Stores data as documents.'),
  tool('postgresql', 'back', 'PostgreSQL', 'Stores data in tables that relate.'),
  tool('scikitlearn', 'learn', 'scikit-learn', 'Classic machine learning in Python.'),
  tool('tensorflow', 'learn', 'TensorFlow', 'Neural networks, built and trained.'),
  tool('systemdesign', 'learn', 'System design', 'How big systems stay up and stay fast.'),
];

// `book` is the project's data-demo on the bookshelf; SQLMind has its own section instead.
export const PROJECTS = [
  {
    name: 'ChatXplore',
    book: 'chat',
    about: 'Reads an exported WhatsApp chat and shows who talks most, when, and about what.',
    tools: ['python', 'react'],
  },
  {
    name: 'URL Shortener',
    book: 'link',
    about: 'Turns long links into six characters, and stops anyone hammering it.',
    tools: ['nodejs', 'express', 'mongodb'],
  },
  {
    name: 'SQLMind',
    about: 'Turns a plain-English question into a SQL query. Built at Truvis.ai.',
    tools: ['postgresql'],
  },
  {
    name: 'Gemini Clone',
    book: 'bot',
    about: 'A chat interface that sends your question to an API and types back the answer.',
    tools: ['react', 'nodejs'],
  },
  {
    name: 'Currency Converter',
    book: 'money',
    about: 'Pick two of 160+ currencies and get the amount from an exchange-rate API.',
    tools: ['javascript'],
  },
  {
    name: 'Amazon Clone',
    book: 'store',
    about: 'The Amazon home page rebuilt with nothing but HTML and CSS.',
    tools: ['html5', 'css3'],
  },
  {
    name: 'This portfolio',
    book: 'site',
    about: 'The site you are on. No framework, and tested on every push.',
    tools: ['html5', 'css3', 'javascript', 'git', 'github'],
  },
];

export const toolById = (id) => TOOLS.find((t) => t.id === id);
export const projectsWith = (id) => PROJECTS.filter((p) => p.tools.includes(id));

/** The tool whose name the last typed letters begin, e.g. "…reac" -> React. Longest match wins. */
export function toolTyped(letters) {
  const text = letters.toLowerCase();
  for (let from = 0; from < text.length - 1; from++) {
    const word = text.slice(from);
    const found = TOOLS.find(({ name }) => name.toLowerCase().startsWith(word));
    // two letters are enough only when they are nearly the whole name ("c+", "gi")
    if (found && (word.length > 2 || found.name.length < 4)) return found;
  }
  return null;
}
