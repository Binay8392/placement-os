export type ExerciseType = 'repeat' | 'read' | 'grammar' | 'jumbled' | 'listen' | 'reading' | 'speak' | 'story';
export type Exercise = { id: string; type: ExerciseType; level: number; prompt: string; passage?: string; options?: string[]; correct?: number; explanation?: string; keyPoints?: string[] };
export const communicationQuestions: Exercise[] = [
  {
    "id": "repeat-0-0",
    "type": "repeat",
    "level": 0,
    "prompt": "Please open the door."
  },
  {
    "id": "repeat-0-1",
    "type": "repeat",
    "level": 0,
    "prompt": "I will call you tomorrow."
  },
  {
    "id": "repeat-0-2",
    "type": "repeat",
    "level": 0,
    "prompt": "The meeting starts at nine."
  },
  {
    "id": "repeat-0-3",
    "type": "repeat",
    "level": 0,
    "prompt": "She completed her work."
  },
  {
    "id": "repeat-0-4",
    "type": "repeat",
    "level": 0,
    "prompt": "We enjoyed the presentation."
  },
  {
    "id": "repeat-0-5",
    "type": "repeat",
    "level": 0,
    "prompt": "The manager scheduled a meeting."
  },
  {
    "id": "repeat-0-6",
    "type": "repeat",
    "level": 0,
    "prompt": "Please bring your notebook."
  },
  {
    "id": "repeat-0-7",
    "type": "repeat",
    "level": 0,
    "prompt": "Our team works together."
  },
  {
    "id": "repeat-1-0",
    "type": "repeat",
    "level": 1,
    "prompt": "The manager scheduled an important meeting for tomorrow morning."
  },
  {
    "id": "repeat-1-1",
    "type": "repeat",
    "level": 1,
    "prompt": "The company provides excellent training for new employees."
  },
  {
    "id": "repeat-1-2",
    "type": "repeat",
    "level": 1,
    "prompt": "We must submit the report before the deadline."
  },
  {
    "id": "repeat-1-3",
    "type": "repeat",
    "level": 1,
    "prompt": "The students were excited to attend the workshop."
  },
  {
    "id": "repeat-1-4",
    "type": "repeat",
    "level": 1,
    "prompt": "Please inform the team about the change in schedule."
  },
  {
    "id": "repeat-1-5",
    "type": "repeat",
    "level": 1,
    "prompt": "The teacher explained the concept using a practical example."
  },
  {
    "id": "repeat-1-6",
    "type": "repeat",
    "level": 1,
    "prompt": "Our department organised a successful training session."
  },
  {
    "id": "repeat-1-7",
    "type": "repeat",
    "level": 1,
    "prompt": "Everyone appreciated her thoughtful contribution to the discussion."
  },
  {
    "id": "repeat-2-0",
    "type": "repeat",
    "level": 2,
    "prompt": "Although the meeting was postponed, the team continued preparing its presentation for the following morning."
  },
  {
    "id": "repeat-2-1",
    "type": "repeat",
    "level": 2,
    "prompt": "The organisation encourages employees to develop new skills through regular training and collaborative projects."
  },
  {
    "id": "repeat-2-2",
    "type": "repeat",
    "level": 2,
    "prompt": "The customer appreciated the prompt response and the professional manner in which the issue was resolved."
  },
  {
    "id": "repeat-2-3",
    "type": "repeat",
    "level": 2,
    "prompt": "Despite unexpected difficulties, the volunteers completed the assignment within the specified deadline."
  },
  {
    "id": "repeat-2-4",
    "type": "repeat",
    "level": 2,
    "prompt": "Effective communication requires careful listening, clear explanations, and respect for different perspectives."
  },
  {
    "id": "repeat-2-5",
    "type": "repeat",
    "level": 2,
    "prompt": "The research team presented its findings to senior management after conducting a comprehensive analysis."
  },
  {
    "id": "read-0-0",
    "type": "read",
    "level": 0,
    "prompt": "Technology helps people learn and work."
  },
  {
    "id": "read-0-1",
    "type": "read",
    "level": 0,
    "prompt": "I enjoy learning new programming languages."
  },
  {
    "id": "read-0-2",
    "type": "read",
    "level": 0,
    "prompt": "Good communication helps teams succeed."
  },
  {
    "id": "read-0-3",
    "type": "read",
    "level": 0,
    "prompt": "The students prepared for their examination."
  },
  {
    "id": "read-0-4",
    "type": "read",
    "level": 0,
    "prompt": "Our company values hard work and honesty."
  },
  {
    "id": "read-0-5",
    "type": "read",
    "level": 0,
    "prompt": "Please arrive at the office on time."
  },
  {
    "id": "read-1-0",
    "type": "read",
    "level": 1,
    "prompt": "Technology has changed the way people communicate, learn, and work in their daily lives."
  },
  {
    "id": "read-1-1",
    "type": "read",
    "level": 1,
    "prompt": "The ability to adapt to new situations is essential for success in a competitive work environment."
  },
  {
    "id": "read-1-2",
    "type": "read",
    "level": 1,
    "prompt": "Effective communication is essential for building strong relationships in the workplace."
  },
  {
    "id": "read-1-3",
    "type": "read",
    "level": 1,
    "prompt": "The development team collaborated closely to deliver a reliable software solution."
  },
  {
    "id": "read-1-4",
    "type": "read",
    "level": 1,
    "prompt": "Regular practice improves your confidence and helps you express ideas clearly."
  },
  {
    "id": "read-1-5",
    "type": "read",
    "level": 1,
    "prompt": "The applicant demonstrated excellent analytical and problem-solving skills."
  },
  {
    "id": "read-2-0",
    "type": "read",
    "level": 2,
    "prompt": "Although the project presented several challenges, the team demonstrated exceptional dedication and successfully completed it within the specified deadline."
  },
  {
    "id": "read-2-1",
    "type": "read",
    "level": 2,
    "prompt": "Organisations increasingly rely on innovative technologies to improve operational efficiency and deliver meaningful customer experiences."
  },
  {
    "id": "read-2-2",
    "type": "read",
    "level": 2,
    "prompt": "Professional development involves continuous learning, constructive feedback, and the willingness to adapt to unfamiliar circumstances."
  },
  {
    "id": "read-2-3",
    "type": "read",
    "level": 2,
    "prompt": "A comprehensive understanding of the problem enables engineers to evaluate alternative solutions and make informed decisions."
  },
  {
    "id": "read-2-4",
    "type": "read",
    "level": 2,
    "prompt": "Successful collaboration requires individuals to articulate their perspectives while acknowledging the opinions of their colleagues."
  },
  {
    "id": "grammar-0-0",
    "type": "grammar",
    "level": 0,
    "prompt": "She ___ to college every day.",
    "options": [
      "go",
      "goes",
      "going",
      "gone"
    ],
    "correct": 1,
    "explanation": "A singular third-person subject takes 'goes'."
  },
  {
    "id": "grammar-0-1",
    "type": "grammar",
    "level": 0,
    "prompt": "He is interested ___ learning Python.",
    "options": [
      "on",
      "at",
      "in",
      "for"
    ],
    "correct": 2,
    "explanation": "The expression is 'interested in'."
  },
  {
    "id": "grammar-0-2",
    "type": "grammar",
    "level": 0,
    "prompt": "They ___ playing cricket now.",
    "options": [
      "is",
      "are",
      "was",
      "be"
    ],
    "correct": 1,
    "explanation": "Use 'are' with 'they'."
  },
  {
    "id": "grammar-0-3",
    "type": "grammar",
    "level": 0,
    "prompt": "I bought ___ umbrella.",
    "options": [
      "a",
      "an",
      "the",
      "some"
    ],
    "correct": 1,
    "explanation": "Use 'an' before a vowel sound."
  },
  {
    "id": "grammar-0-4",
    "type": "grammar",
    "level": 0,
    "prompt": "She ___ the email yesterday.",
    "options": [
      "send",
      "sent",
      "sends",
      "sending"
    ],
    "correct": 1,
    "explanation": "The past tense of send is sent."
  },
  {
    "id": "grammar-0-5",
    "type": "grammar",
    "level": 0,
    "prompt": "I have lived here ___ 2023.",
    "options": [
      "for",
      "since",
      "during",
      "at"
    ],
    "correct": 1,
    "explanation": "Since introduces a starting point."
  },
  {
    "id": "grammar-1-0",
    "type": "grammar",
    "level": 1,
    "prompt": "If I ___ enough time, I would learn Java.",
    "options": [
      "have",
      "had",
      "has",
      "having"
    ],
    "correct": 1,
    "explanation": "Second conditional: if + past simple."
  },
  {
    "id": "grammar-1-1",
    "type": "grammar",
    "level": 1,
    "prompt": "Neither of the answers ___ correct.",
    "options": [
      "are",
      "is",
      "were",
      "have"
    ],
    "correct": 1,
    "explanation": "In formal usage, neither takes a singular verb."
  },
  {
    "id": "grammar-1-2",
    "type": "grammar",
    "level": 1,
    "prompt": "The files ___ checked before the meeting.",
    "options": [
      "was",
      "were",
      "has",
      "is"
    ],
    "correct": 1,
    "explanation": "Plural files requires were."
  },
  {
    "id": "grammar-1-3",
    "type": "grammar",
    "level": 1,
    "prompt": "She asked me where I ___.",
    "options": [
      "live",
      "lived",
      "living",
      "am living"
    ],
    "correct": 1,
    "explanation": "Reported speech usually backshifts the verb."
  },
  {
    "id": "grammar-1-4",
    "type": "grammar",
    "level": 1,
    "prompt": "He is responsible ___ maintaining the database.",
    "options": [
      "of",
      "for",
      "on",
      "with"
    ],
    "correct": 1,
    "explanation": "Responsible for is the correct expression."
  },
  {
    "id": "grammar-1-5",
    "type": "grammar",
    "level": 1,
    "prompt": "By next month, I ___ the course.",
    "options": [
      "finished",
      "will have finished",
      "finish",
      "had finished"
    ],
    "correct": 1,
    "explanation": "Future perfect expresses completion before a future time."
  },
  {
    "id": "grammar-2-0",
    "type": "grammar",
    "level": 2,
    "prompt": "Had I known about the deadline, I ___ earlier.",
    "options": [
      "will apply",
      "would have applied",
      "would apply",
      "applied"
    ],
    "correct": 1,
    "explanation": "A third conditional describes a hypothetical past."
  },
  {
    "id": "grammar-2-1",
    "type": "grammar",
    "level": 2,
    "prompt": "The report, along with its appendices, ___ ready.",
    "options": [
      "are",
      "were",
      "is",
      "have been"
    ],
    "correct": 2,
    "explanation": "The subject is the singular report."
  },
  {
    "id": "grammar-2-2",
    "type": "grammar",
    "level": 2,
    "prompt": "The manager insisted that he ___ present.",
    "options": [
      "is",
      "was",
      "be",
      "being"
    ],
    "correct": 2,
    "explanation": "The mandative subjunctive uses the base form."
  },
  {
    "id": "grammar-2-3",
    "type": "grammar",
    "level": 2,
    "prompt": "No sooner had she arrived ___ the meeting began.",
    "options": [
      "when",
      "than",
      "then",
      "that"
    ],
    "correct": 1,
    "explanation": "The correlative construction is no sooner...than."
  },
  {
    "id": "grammar-2-4",
    "type": "grammar",
    "level": 2,
    "prompt": "I regret ___ you that your application was unsuccessful.",
    "options": [
      "informing",
      "to inform",
      "inform",
      "informed"
    ],
    "correct": 1,
    "explanation": "Regret to inform introduces unwelcome news."
  },
  {
    "id": "jumbled-0-0",
    "type": "jumbled",
    "level": 0,
    "prompt": "I practise English every day."
  },
  {
    "id": "jumbled-0-1",
    "type": "jumbled",
    "level": 0,
    "prompt": "She is reading a book."
  },
  {
    "id": "jumbled-0-2",
    "type": "jumbled",
    "level": 0,
    "prompt": "The meeting starts at ten."
  },
  {
    "id": "jumbled-0-3",
    "type": "jumbled",
    "level": 0,
    "prompt": "We completed the project."
  },
  {
    "id": "jumbled-0-4",
    "type": "jumbled",
    "level": 0,
    "prompt": "They are waiting outside."
  },
  {
    "id": "jumbled-0-5",
    "type": "jumbled",
    "level": 0,
    "prompt": "Please close the window."
  },
  {
    "id": "jumbled-1-0",
    "type": "jumbled",
    "level": 1,
    "prompt": "The team completed the project successfully."
  },
  {
    "id": "jumbled-1-1",
    "type": "jumbled",
    "level": 1,
    "prompt": "I would like to improve my communication skills."
  },
  {
    "id": "jumbled-1-2",
    "type": "jumbled",
    "level": 1,
    "prompt": "The manager asked us to submit the report."
  },
  {
    "id": "jumbled-1-3",
    "type": "jumbled",
    "level": 1,
    "prompt": "She has been working on a new project."
  },
  {
    "id": "jumbled-1-4",
    "type": "jumbled",
    "level": 1,
    "prompt": "We should discuss the issue before making a decision."
  },
  {
    "id": "jumbled-2-0",
    "type": "jumbled",
    "level": 2,
    "prompt": "Although it was raining, the team continued working."
  },
  {
    "id": "jumbled-2-1",
    "type": "jumbled",
    "level": 2,
    "prompt": "The results were announced after the evaluation was completed."
  },
  {
    "id": "jumbled-2-2",
    "type": "jumbled",
    "level": 2,
    "prompt": "If we had started earlier, we would have finished on time."
  },
  {
    "id": "jumbled-2-3",
    "type": "jumbled",
    "level": 2,
    "prompt": "The employee who organised the event received an award."
  },
  {
    "id": "jumbled-2-4",
    "type": "jumbled",
    "level": 2,
    "prompt": "The company encourages its employees to participate in training programmes."
  },
  {
    "id": "listen-0-0",
    "type": "listen",
    "level": 0,
    "passage": "Riya has an interview on Monday at ten in the morning. She plans to leave home at eight.",
    "prompt": "When is Riya's interview?",
    "options": [
      "Monday at ten",
      "Monday at eight",
      "Tuesday at ten",
      "Friday at eight"
    ],
    "correct": 0,
    "explanation": "The interview is Monday at ten."
  },
  {
    "id": "listen-0-1",
    "type": "listen",
    "level": 0,
    "passage": "Amit ordered a laptop online. It arrived on Friday, two days earlier than expected.",
    "prompt": "When did the laptop arrive?",
    "options": [
      "Monday",
      "Friday",
      "Sunday",
      "Wednesday"
    ],
    "correct": 1,
    "explanation": "It arrived Friday."
  },
  {
    "id": "listen-0-2",
    "type": "listen",
    "level": 0,
    "passage": "The library closes at six on weekdays and four on Saturdays.",
    "prompt": "When does the library close on Saturdays?",
    "options": [
      "Six",
      "Five",
      "Four",
      "Seven"
    ],
    "correct": 2,
    "explanation": "It closes at four on Saturdays."
  },
  {
    "id": "listen-1-0",
    "type": "listen",
    "level": 1,
    "passage": "Meera was preparing for an interview when her internet connection stopped working. She contacted the support team, used her mobile hotspot, and joined the interview on time.",
    "prompt": "How did Meera join the interview?",
    "options": [
      "Using a mobile hotspot",
      "She rescheduled it",
      "Using the library Wi-Fi",
      "She borrowed a laptop"
    ],
    "correct": 0,
    "explanation": "She used her mobile hotspot."
  },
  {
    "id": "listen-1-1",
    "type": "listen",
    "level": 1,
    "passage": "The manager moved the weekly meeting from Tuesday to Thursday because several employees were attending a training programme.",
    "prompt": "Why was the meeting moved?",
    "options": [
      "The manager was sick",
      "Employees were attending training",
      "The office was closed",
      "The report was lost"
    ],
    "correct": 1,
    "explanation": "Employees were attending a training programme."
  },
  {
    "id": "listen-1-2",
    "type": "listen",
    "level": 1,
    "passage": "The team received feedback about slow loading times and decided to optimise its website before adding any new features.",
    "prompt": "What did the team prioritise?",
    "options": [
      "Adding features",
      "Improving website speed",
      "Hiring employees",
      "Changing the logo"
    ],
    "correct": 1,
    "explanation": "They prioritised website performance."
  },
  {
    "id": "listen-2-0",
    "type": "listen",
    "level": 2,
    "passage": "A company introduced flexible working hours after noticing that employees struggled to balance commuting with family responsibilities. A pilot programme showed improved satisfaction, although managers raised concerns about coordination.",
    "prompt": "What concern did managers raise?",
    "options": [
      "Customer demand",
      "Team coordination",
      "Office rent",
      "Employee salaries"
    ],
    "correct": 1,
    "explanation": "Managers raised coordination concerns."
  },
  {
    "id": "listen-2-1",
    "type": "listen",
    "level": 2,
    "passage": "Despite a rise in customer enquiries, the support department reduced average response times by introducing an automated assignment system that directed requests to specialised teams.",
    "prompt": "What helped reduce response times?",
    "options": [
      "Fewer enquiries",
      "More office hours",
      "Automated request assignment",
      "Lower prices"
    ],
    "correct": 2,
    "explanation": "The automated assignment system directed requests to specialists."
  },
  {
    "id": "listen-2-2",
    "type": "listen",
    "level": 2,
    "passage": "A college launched a mentorship initiative to connect students with experienced alumni. Participants reported greater career clarity, but scheduling remained challenging due to varying professional commitments.",
    "prompt": "What difficulty remained?",
    "options": [
      "Lack of student interest",
      "Scheduling",
      "High tuition",
      "Poor internet"
    ],
    "correct": 1,
    "explanation": "Scheduling was still difficult."
  },
  {
    "id": "reading-0-0",
    "type": "reading",
    "level": 0,
    "passage": "Anu goes to the library every Saturday. She borrows books about science and technology.",
    "prompt": "What kind of books does Anu borrow?",
    "options": [
      "Sports",
      "Science and technology",
      "Cooking",
      "History"
    ],
    "correct": 1,
    "explanation": "The passage states science and technology."
  },
  {
    "id": "reading-0-1",
    "type": "reading",
    "level": 0,
    "passage": "A bus leaves the station at 7 a.m. and reaches the college at 8 a.m.",
    "prompt": "How long is the journey?",
    "options": [
      "30 minutes",
      "One hour",
      "Two hours",
      "Three hours"
    ],
    "correct": 1,
    "explanation": "8 a.m. minus 7 a.m. equals one hour."
  },
  {
    "id": "reading-0-2",
    "type": "reading",
    "level": 0,
    "passage": "The office will remain closed on Tuesday for maintenance. It will reopen on Wednesday.",
    "prompt": "When will the office reopen?",
    "options": [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday"
    ],
    "correct": 2,
    "explanation": "It reopens on Wednesday."
  },
  {
    "id": "reading-1-0",
    "type": "reading",
    "level": 1,
    "passage": "Several students formed a study group to prepare for campus placements. Each member taught a different subject. Over time, the students improved their understanding and became more confident.",
    "prompt": "Why did the group help the students?",
    "options": [
      "They avoided studying",
      "They shared their knowledge",
      "They received higher salaries",
      "They cancelled interviews"
    ],
    "correct": 1,
    "explanation": "Members taught different subjects to each other."
  },
  {
    "id": "reading-1-1",
    "type": "reading",
    "level": 1,
    "passage": "A software company adopted a new testing tool to identify bugs early in development. Initially, employees needed training, but the tool eventually reduced the number of defects in released products.",
    "prompt": "What was the eventual benefit?",
    "options": [
      "More defects",
      "Less training",
      "Fewer product defects",
      "Fewer employees"
    ],
    "correct": 2,
    "explanation": "The tool reduced defects."
  },
  {
    "id": "reading-1-2",
    "type": "reading",
    "level": 1,
    "passage": "A local business started accepting digital payments. Customers found transactions easier, and the business could track sales more accurately.",
    "prompt": "What benefit did the business receive?",
    "options": [
      "Better sales tracking",
      "Longer queues",
      "Fewer payment choices",
      "More paperwork"
    ],
    "correct": 0,
    "explanation": "It could track sales more accurately."
  },
  {
    "id": "reading-2-0",
    "type": "reading",
    "level": 2,
    "passage": "Remote work offers employees greater flexibility and reduces commuting time. However, organisations must create effective communication practices to maintain collaboration. A hybrid arrangement can address both priorities when expectations are clearly defined.",
    "prompt": "What is the main idea?",
    "options": [
      "Remote work is always superior",
      "Hybrid work can balance flexibility and collaboration",
      "Commutes improve productivity",
      "Communication is unimportant"
    ],
    "correct": 1,
    "explanation": "The passage presents hybrid work as a possible balance."
  },
  {
    "id": "reading-2-1",
    "type": "reading",
    "level": 2,
    "passage": "While automation can increase productivity by handling repetitive tasks, employers must consider how workforce skills evolve. Training programmes can help employees transition into roles that require judgement, creativity, and interpersonal skills.",
    "prompt": "What solution is suggested?",
    "options": [
      "Eliminate all human roles",
      "Avoid automation",
      "Train employees for evolving responsibilities",
      "Reduce creativity"
    ],
    "correct": 2,
    "explanation": "Training helps employees transition."
  },
  {
    "id": "reading-2-2",
    "type": "reading",
    "level": 2,
    "passage": "The initial marketing campaign attracted considerable attention, but conversion rates remained low. The company adjusted its message to highlight practical benefits rather than technical specifications, resulting in stronger engagement.",
    "prompt": "Why did the company adjust its message?",
    "options": [
      "To improve weak conversion",
      "To reduce visibility",
      "To increase technical detail",
      "To stop the campaign"
    ],
    "correct": 0,
    "explanation": "Attention was high, but conversion remained low."
  },
  {
    "id": "speak-0-0",
    "type": "speak",
    "level": 0,
    "prompt": "Introduce yourself."
  },
  {
    "id": "speak-0-1",
    "type": "speak",
    "level": 0,
    "prompt": "Describe your favourite subject."
  },
  {
    "id": "speak-0-2",
    "type": "speak",
    "level": 0,
    "prompt": "Talk about your college life."
  },
  {
    "id": "speak-0-3",
    "type": "speak",
    "level": 0,
    "prompt": "Describe your daily routine."
  },
  {
    "id": "speak-0-4",
    "type": "speak",
    "level": 0,
    "prompt": "Explain why you want to become a software engineer."
  },
  {
    "id": "speak-1-0",
    "type": "speak",
    "level": 1,
    "prompt": "Importance of teamwork in the workplace."
  },
  {
    "id": "speak-1-1",
    "type": "speak",
    "level": 1,
    "prompt": "Advantages and disadvantages of social media."
  },
  {
    "id": "speak-1-2",
    "type": "speak",
    "level": 1,
    "prompt": "A challenge you overcame."
  },
  {
    "id": "speak-1-3",
    "type": "speak",
    "level": 1,
    "prompt": "How artificial intelligence helps students."
  },
  {
    "id": "speak-1-4",
    "type": "speak",
    "level": 1,
    "prompt": "Why communication skills matter in a career."
  },
  {
    "id": "speak-2-0",
    "type": "speak",
    "level": 2,
    "prompt": "How should companies balance automation and human skills?"
  },
  {
    "id": "speak-2-1",
    "type": "speak",
    "level": 2,
    "prompt": "Should employees work remotely or from an office?"
  },
  {
    "id": "speak-2-2",
    "type": "speak",
    "level": 2,
    "prompt": "Describe how you handled a disagreement in a team."
  },
  {
    "id": "speak-2-3",
    "type": "speak",
    "level": 2,
    "prompt": "How can technology improve access to education?"
  },
  {
    "id": "speak-2-4",
    "type": "speak",
    "level": 2,
    "prompt": "Discuss the importance of ethical decision-making in software engineering."
  },
  {
    "id": "story-0-0",
    "type": "story",
    "level": 0,
    "passage": "Ravi missed his bus on the day of an exam. He called his friend, who gave him a ride. Ravi arrived on time and completed the exam.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "Ravi",
      "missed bus",
      "friend gave ride",
      "arrived on time",
      "completed exam"
    ]
  },
  {
    "id": "story-0-1",
    "type": "story",
    "level": 0,
    "passage": "Neha wanted to learn coding. She studied for thirty minutes every day. After a month, she built her first website.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "Neha",
      "learn coding",
      "studied daily",
      "one month",
      "built website"
    ]
  },
  {
    "id": "story-0-2",
    "type": "story",
    "level": 0,
    "passage": "Arun lost his notebook at college. He asked his classmates for help. One classmate found it in the library and returned it.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "Arun",
      "lost notebook",
      "asked classmates",
      "library",
      "returned notebook"
    ]
  },
  {
    "id": "story-1-0",
    "type": "story",
    "level": 1,
    "passage": "Priya was assigned to lead a team project, but the members could not agree on their approach. She organised a meeting, listened to everyone's suggestions, and divided the work. The team delivered a successful presentation.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "Priya",
      "team disagreement",
      "organised meeting",
      "divided work",
      "successful presentation"
    ]
  },
  {
    "id": "story-1-1",
    "type": "story",
    "level": 1,
    "passage": "A student named Rahul had difficulty speaking English during interviews. He began recording his answers every evening and listening to them. With regular practice and feedback, he became more confident during his next interview.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "Rahul",
      "English difficulty",
      "recorded answers",
      "regular practice",
      "confidence"
    ]
  },
  {
    "id": "story-1-2",
    "type": "story",
    "level": 1,
    "passage": "An internet outage interrupted a company's online product demonstration. The presenter switched to an offline recording, answered customer questions, and rescheduled the live demonstration.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "internet outage",
      "product demonstration",
      "offline recording",
      "answered questions",
      "rescheduled"
    ]
  },
  {
    "id": "story-2-0",
    "type": "story",
    "level": 2,
    "passage": "A small engineering team was preparing to release a new mobile application when testers discovered a serious accessibility issue. Rather than ignoring the problem to meet the deadline, the team informed the client, revised the interface, and conducted user testing. The client appreciated the transparency, and the application launched successfully a week later.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "engineering team",
      "accessibility issue",
      "informed client",
      "revised and tested",
      "successful launch"
    ]
  },
  {
    "id": "story-2-1",
    "type": "story",
    "level": 2,
    "passage": "A graduate received feedback that his technical skills were good but his explanations were unclear. He created a practice plan, asked classmates to conduct mock interviews, and focused on simple structured responses. Eventually, he performed confidently in an interview and received a job offer.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "graduate",
      "unclear explanations",
      "practice plan",
      "mock interviews",
      "job offer"
    ]
  },
  {
    "id": "story-2-2",
    "type": "story",
    "level": 2,
    "passage": "A community centre introduced a digital literacy course for older residents. Some were hesitant to use smartphones, so volunteers created step-by-step demonstrations and offered individual support. Over several weeks, learners became comfortable using digital services and shared their knowledge with others.",
    "prompt": "Retell the story in your own words.",
    "keyPoints": [
      "community centre",
      "older residents",
      "hesitation",
      "volunteer support",
      "digital skills"
    ]
  }
];
