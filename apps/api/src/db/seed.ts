import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { closeDatabase, query, withTransaction } from './index';
import { runMigrations } from './migrate';
import { ensureArtworkAssets } from '../utils/artwork';

const OFFICIAL_POSTERS: Record<string, string | null> = (() => {
  try {
    const distPath = path.resolve(__dirname, 'curated_posters.json');
    const srcPath = path.resolve(__dirname, '../../src/db/curated_posters.json');
    const p = fs.existsSync(distPath) ? distPath : srcPath;
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as Record<string, string | null>;
    }
  } catch {
    // fallback to local artwork
  }
  return {};
})();

interface ContentSeed {
  title: string;
  type: 'movie' | 'series';
  year: number;
  duration: number;
  rating: string;
  imdb: number;
  director: string;
  language: string;
  industry: 'Bollywood' | 'South Indian' | 'Hollywood' | 'Indian Web Series' | 'Global Series';
  plan: 'basic' | 'standard' | 'ultra';
  featured?: boolean;
  trending: number;
  cats: string[];
  synopsis: string;
  cast: string[];
  tags: string[];
}

const CATEGORIES = [
  { name: 'Bollywood', slug: 'bollywood', color: '#E11D48', desc: 'Hindi cinema blockbusters, dramas, and action spectacles.' },
  { name: 'South Indian Cinema', slug: 'south-indian', color: '#F97316', desc: 'Pan-India Tamil, Telugu, Kannada, and Malayalam epics.' },
  { name: 'Hollywood', slug: 'hollywood', color: '#7C3AED', desc: 'Global theatrical tentpoles, sci-fi, and Oscar winners.' },
  { name: 'Action & Espionage', slug: 'action-espionage', color: '#BE123C', desc: 'High-octane chases, tactical missions, and mass action.' },
  { name: 'Sci-Fi & Fantasy', slug: 'sci-fi-fantasy', color: '#A78BFA', desc: 'Mythic futures, space odysseys, and alternate realms.' },
  { name: 'Crime & Thriller', slug: 'crime-thriller', color: '#E11D48', desc: 'Gritty underworld sagas, mysteries, and edge-of-seat thrillers.' },
  { name: 'Prestige Drama', slug: 'prestige-drama', color: '#F59E0B', desc: 'Character-driven biographies, family epics, and social dramas.' },
  { name: 'Indian Web Series', slug: 'indian-web-series', color: '#FB7185', desc: 'Binge-worthy Hindi and regional streaming originals.' },
  { name: 'Global Web Series', slug: 'global-web-series', color: '#9333EA', desc: 'Critically acclaimed international television series.' },
  { name: 'Horror & Mystery', slug: 'horror-mystery', color: '#D97706', desc: 'Folklore chills, supernatural lore, and psychological suspense.' },
];

const MOVIES: ContentSeed[] = [
  {
    title: 'Dhurandhar',
    type: 'movie',
    year: 2025,
    duration: 9600,
    rating: 'UA',
    imdb: 8.5,
    director: 'Aditya Dhar',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'ultra',
    featured: true,
    trending: 99.4,
    cats: ['bollywood', 'action-espionage', 'crime-thriller'],
    synopsis: 'An uncompromising covert intelligence operative infiltrates a cross-border syndicate in a high-stakes espionage thriller inspired by covert operations.',
    cast: ['Ranveer Singh', 'Sanjay Dutt', 'Akshaye Khanna', 'R. Madhavan'],
    tags: ['Bollywood', 'Espionage', '4K HDR'],
  },
  {
    title: 'Kalki 2898 AD',
    type: 'movie',
    year: 2024,
    duration: 10800,
    rating: 'UA',
    imdb: 7.8,
    director: 'Nag Ashwin',
    language: 'Telugu',
    industry: 'South Indian',
    plan: 'ultra',
    featured: true,
    trending: 98.7,
    cats: ['south-indian', 'sci-fi-fantasy', 'action-espionage'],
    synopsis: 'In a dystopian future centered around the last surviving city of Kasi, a bounty hunter crosses paths with a rebel carrying the hope of a new era.',
    cast: ['Prabhas', 'Amitabh Bachchan', 'Kamal Haasan', 'Deepika Padukone'],
    tags: ['Pan-India', 'Sci-Fi Myth', '4K Dolby'],
  },
  {
    title: 'Pushpa 2: The Rule',
    type: 'movie',
    year: 2024,
    duration: 12000,
    rating: 'UA',
    imdb: 7.9,
    director: 'Sukumar',
    language: 'Telugu',
    industry: 'South Indian',
    plan: 'standard',
    featured: true,
    trending: 98.2,
    cats: ['south-indian', 'action-espionage', 'crime-thriller'],
    synopsis: 'Pushpa Raj expands his red sandalwood empire across international borders while confronting relentless police officer Bhanwar Singh Shekhawat.',
    cast: ['Allu Arjun', 'Rashmika Mandanna', 'Fahadh Faasil'],
    tags: ['Mass Action', 'Pan-India', 'Blockbuster'],
  },
  {
    title: 'Interstellar',
    type: 'movie',
    year: 2014,
    duration: 10140,
    rating: 'PG-13',
    imdb: 8.7,
    director: 'Christopher Nolan',
    language: 'English',
    industry: 'Hollywood',
    plan: 'ultra',
    featured: true,
    trending: 97.9,
    cats: ['hollywood', 'sci-fi-fantasy', 'prestige-drama'],
    synopsis: 'When Earth becomes uninhabitable, a former NASA pilot leads a crew through a wormhole near Saturn to find a new home for humanity.',
    cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'],
    tags: ['IMAX', 'Sci-Fi Masterpiece', '4K HDR'],
  },
  {
    title: 'Jawan',
    type: 'movie',
    year: 2023,
    duration: 10140,
    rating: 'UA',
    imdb: 7.5,
    director: 'Atlee',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'standard',
    featured: true,
    trending: 97.1,
    cats: ['bollywood', 'action-espionage'],
    synopsis: 'A prison warden orchestrates daring vigilante missions with an all-women squad to expose systemic corruption and avenge a decades-old betrayal.',
    cast: ['Shah Rukh Khan', 'Nayanthara', 'Vijay Sethupathi'],
    tags: ['Bollywood', 'Vigilante Action', 'Blockbuster'],
  },
  {
    title: 'Jailer',
    type: 'movie',
    year: 2023,
    duration: 10080,
    rating: 'UA',
    imdb: 7.6,
    director: 'Nelson Dilipkumar',
    language: 'Tamil',
    industry: 'South Indian',
    plan: 'standard',
    trending: 96.8,
    cats: ['south-indian', 'action-espionage', 'crime-thriller'],
    synopsis: 'A retired, mild-mannered jailer unleashes his ruthless past when an idol-smuggling syndicate threatens his family.',
    cast: ['Rajinikanth', 'Vinayakan', 'Ramya Krishnan', 'Mohanlal'],
    tags: ['Tamil', 'Action Thriller', 'Superstar'],
  },
  {
    title: 'KGF: Chapter 2',
    type: 'movie',
    year: 2022,
    duration: 10080,
    rating: 'UA',
    imdb: 8.2,
    director: 'Prashanth Neel',
    language: 'Kannada',
    industry: 'South Indian',
    plan: 'ultra',
    trending: 96.5,
    cats: ['south-indian', 'action-espionage', 'crime-thriller'],
    synopsis: 'Rocky claims absolute control over the Kolar Gold Fields while facing formidable enemies Adheera and Prime Minister Ramika Sen.',
    cast: ['Yash', 'Sanjay Dutt', 'Raveena Tandon', 'Srinidhi Shetty'],
    tags: ['Kannada', 'Pan-India', '4K HDR'],
  },
  {
    title: 'Animal',
    type: 'movie',
    year: 2023,
    duration: 12060,
    rating: 'A',
    imdb: 6.9,
    director: 'Sandeep Reddy Vanga',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'standard',
    trending: 95.9,
    cats: ['bollywood', 'crime-thriller', 'prestige-drama'],
    synopsis: 'A fiercely devoted son descends into a ruthless underworld war after an assassination attempt on his estranged industrialist father.',
    cast: ['Ranbir Kapoor', 'Anil Kapoor', 'Bobby Deol', 'Rashmika Mandanna'],
    tags: ['Bollywood', 'Crime Saga', 'Intense'],
  },
  {
    title: 'RRR',
    type: 'movie',
    year: 2022,
    duration: 11220,
    rating: 'UA',
    imdb: 7.8,
    director: 'S. S. Rajamouli',
    language: 'Telugu',
    industry: 'South Indian',
    plan: 'ultra',
    trending: 95.4,
    cats: ['south-indian', 'action-espionage', 'prestige-drama'],
    synopsis: 'Two legendary Indian revolutionaries forge an unlikely brotherhood in 1920s Delhi before confronting the British Raj.',
    cast: ['N. T. Rama Rao Jr.', 'Ram Charan', 'Alia Bhatt', 'Ajay Devgn'],
    tags: ['Oscar Winner', 'Telugu', 'Epic'],
  },
  {
    title: 'Kantara',
    type: 'movie',
    year: 2022,
    duration: 8880,
    rating: 'UA',
    imdb: 8.2,
    director: 'Rishab Shetty',
    language: 'Kannada',
    industry: 'South Indian',
    plan: 'basic',
    trending: 95.0,
    cats: ['south-indian', 'horror-mystery', 'prestige-drama'],
    synopsis: 'In a coastal Karnataka forest village, a fiery Kambala champion clashes with a forest officer while ancient guardian spirits awaken.',
    cast: ['Rishab Shetty', 'Sapthami Gowda', 'Kishore'],
    tags: ['Folklore', 'Kannada', 'Critically Acclaimed'],
  },
  {
    title: 'Oppenheimer',
    type: 'movie',
    year: 2023,
    duration: 10800,
    rating: 'R',
    imdb: 8.3,
    director: 'Christopher Nolan',
    language: 'English',
    industry: 'Hollywood',
    plan: 'ultra',
    trending: 94.7,
    cats: ['hollywood', 'prestige-drama'],
    synopsis: 'The gripping chronicle of theoretical physicist J. Robert Oppenheimer and his pivotal role in developing the atomic bomb during World War II.',
    cast: ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.'],
    tags: ['Best Picture', 'IMAX', 'Biography'],
  },
  // 51 more real Bollywood, South Indian, and Hollywood movies
  {
    title: 'Pathaan',
    type: 'movie',
    year: 2023,
    duration: 8760,
    rating: 'UA',
    imdb: 6.8,
    director: 'Siddharth Anand',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'basic',
    trending: 92.1,
    cats: ['bollywood', 'action-espionage'],
    synopsis: 'An exiled RAW agent races across continents to stop a rogue mercenary from unleashing a devastating biological weapon.',
    cast: ['Shah Rukh Khan', 'Deepika Padukone', 'John Abraham'],
    tags: ['Spy Universe', 'Bollywood'],
  },
  {
    title: 'Stree 2',
    type: 'movie',
    year: 2024,
    duration: 8940,
    rating: 'UA',
    imdb: 7.4,
    director: 'Amar Kaushik',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'standard',
    trending: 93.4,
    cats: ['bollywood', 'horror-mystery'],
    synopsis: 'The town of Chanderi faces a terrifying headless entity named Sarkata, forcing Vicky and his friends to seek Stree’s protection.',
    cast: ['Rajkummar Rao', 'Shraddha Kapoor', 'Pankaj Tripathi'],
    tags: ['Horror Comedy', 'Bollywood'],
  },
  {
    title: '12th Fail',
    type: 'movie',
    year: 2023,
    duration: 8820,
    rating: 'U',
    imdb: 8.9,
    director: 'Vidhu Vinod Chopra',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'basic',
    trending: 94.2,
    cats: ['bollywood', 'prestige-drama'],
    synopsis: 'Inspired by real events, Manoj Kumar Sharma overcomes crushing poverty to restart his academic journey and clear India’s toughest civil service exam.',
    cast: ['Vikrant Massey', 'Medha Shankr', 'Anant V Joshi'],
    tags: ['Inspirational', 'Top Rated'],
  },
  {
    title: 'Drishyam 2',
    type: 'movie',
    year: 2022,
    duration: 8400,
    rating: 'UA',
    imdb: 8.2,
    director: 'Abhishek Pathak',
    language: 'Hindi',
    industry: 'Bollywood',
    plan: 'basic',
    trending: 91.5,
    cats: ['bollywood', 'crime-thriller'],
    synopsis: 'Seven years after covering up a crime, Vijay Salgaonkar must outwit a relentless police investigation that threatens to expose his family.',
    cast: ['Ajay Devgn', 'Tabu', 'Akshaye Khanna'],
    tags: ['Suspense', 'Thriller'],
  },
  {
    title: 'Vikram',
    type: 'movie',
    year: 2022,
    duration: 10500,
    rating: 'UA',
    imdb: 8.3,
    director: 'Lokesh Kanagaraj',
    language: 'Tamil',
    industry: 'South Indian',
    plan: 'standard',
    trending: 93.8,
    cats: ['south-indian', 'action-espionage', 'crime-thriller'],
    synopsis: 'A special investigator uncovers a masked vigilante war linked to a ruthless drug cartel while hunting his son’s killers.',
    cast: ['Kamal Haasan', 'Vijay Sethupathi', 'Fahadh Faasil'],
    tags: ['LCU', 'Tamil', 'Action'],
  },
  {
    title: 'Leo',
    type: 'movie',
    year: 2023,
    duration: 9840,
    rating: 'UA',
    imdb: 7.3,
    director: 'Lokesh Kanagaraj',
    language: 'Tamil',
    industry: 'South Indian',
    plan: 'standard',
    trending: 91.9,
    cats: ['south-indian', 'action-espionage', 'crime-thriller'],
    synopsis: 'A mild-mannered cafe owner in Himachal Pradesh becomes a reluctant local hero, drawing the attention of a dangerous cartel claiming he is their long-lost associate.',
    cast: ['Vijay', 'Sanjay Dutt', 'Trisha Krishnan'],
    tags: ['Tamil', 'LCU'],
  },
  {
    title: 'Salaar: Part 1 – Ceasefire',
    type: 'movie',
    year: 2023,
    duration: 10500,
    rating: 'A',
    imdb: 6.7,
    director: 'Prashanth Neel',
    language: 'Telugu',
    industry: 'South Indian',
    plan: 'ultra',
    trending: 92.6,
    cats: ['south-indian', 'action-espionage'],
    synopsis: 'A fierce tribesman returns to the violent dystopian city-state of Khansaar to honor a childhood oath to its embattled prince.',
    cast: ['Prabhas', 'Prithviraj Sukumaran', 'Shruti Haasan'],
    tags: ['Telugu', 'Action Epic'],
  },
  {
    title: 'Baahubali 2: The Conclusion',
    type: 'movie',
    year: 2017,
    duration: 10020,
    rating: 'UA',
    imdb: 8.2,
    director: 'S. S. Rajamouli',
    language: 'Telugu',
    industry: 'South Indian',
    plan: 'basic',
    trending: 93.1,
    cats: ['south-indian', 'prestige-drama', 'action-espionage'],
    synopsis: 'Shiva learns his royal heritage as Mahendra Baahubali and rises to reclaim the throne of Mahishmati from the tyrant Bhallaladeva.',
    cast: ['Prabhas', 'Rana Daggubati', 'Anushka Shetty'],
    tags: ['Epic', 'Telugu'],
  },
  {
    title: 'Manjummel Boys',
    type: 'movie',
    year: 2024,
    duration: 8100,
    rating: 'U',
    imdb: 8.3,
    director: 'Chidambaram',
    language: 'Malayalam',
    industry: 'South Indian',
    plan: 'basic',
    trending: 92.4,
    cats: ['south-indian', 'prestige-drama'],
    synopsis: 'A group of friends from Kochi embark on an extraordinary rescue mission when one of them falls into the treacherous Guna Caves.',
    cast: ['Soubin Shahir', 'Sreenath Bhasi', 'Balu Varghese'],
    tags: ['Malayalam', 'Survival'],
  },
  {
    title: 'Aavesham',
    type: 'movie',
    year: 2024,
    duration: 9480,
    rating: 'UA',
    imdb: 7.9,
    director: 'Jithu Madhavan',
    language: 'Malayalam',
    industry: 'South Indian',
    plan: 'basic',
    trending: 91.2,
    cats: ['south-indian', 'action-espionage'],
    synopsis: 'Three college freshmen in Bengaluru befriend an eccentric local gangster named Ranga to settle a campus rivalry.',
    cast: ['Fahadh Faasil', 'Hipzster', 'Mithun Jai Shankar'],
    tags: ['Malayalam', 'Action Comedy'],
  },
  {
    title: 'Inception',
    type: 'movie',
    year: 2010,
    duration: 8880,
    rating: 'PG-13',
    imdb: 8.8,
    director: 'Christopher Nolan',
    language: 'English',
    industry: 'Hollywood',
    plan: 'standard',
    trending: 94.0,
    cats: ['hollywood', 'sci-fi-fantasy', 'action-espionage'],
    synopsis: 'A skilled thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea into a CEO’s mind.',
    cast: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'],
    tags: ['Sci-Fi', 'Mind-Bending'],
  },
  {
    title: 'The Dark Knight',
    type: 'movie',
    year: 2008,
    duration: 9120,
    rating: 'PG-13',
    imdb: 9.0,
    director: 'Christopher Nolan',
    language: 'English',
    industry: 'Hollywood',
    plan: 'basic',
    trending: 95.8,
    cats: ['hollywood', 'action-espionage', 'crime-thriller'],
    synopsis: 'Batman faces his greatest psychological and moral test when the chaotic Joker plunges Gotham City into anarchy.',
    cast: ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart'],
    tags: ['Classic', 'Crime Action'],
  },
  {
    title: 'Dune: Part Two',
    type: 'movie',
    year: 2024,
    duration: 9960,
    rating: 'PG-13',
    imdb: 8.5,
    director: 'Denis Villeneuve',
    language: 'English',
    industry: 'Hollywood',
    plan: 'ultra',
    trending: 94.5,
    cats: ['hollywood', 'sci-fi-fantasy'],
    synopsis: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.',
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson', 'Javier Bardem'],
    tags: ['4K HDR', 'Sci-Fi Epic'],
  },
  {
    title: 'Dunkirk',
    type: 'movie',
    year: 2017,
    duration: 6360,
    rating: 'PG-13',
    imdb: 7.8,
    director: 'Christopher Nolan',
    language: 'English',
    industry: 'Hollywood',
    plan: 'basic',
    trending: 86.2,
    cats: ['hollywood', 'prestige-drama'],
    synopsis: 'Allied soldiers from Belgium, the British Commonwealth, and France are surrounded by the German Army on the beaches of Dunkirk.',
    cast: ['Fionn Whitehead', 'Tom Hardy', 'Cillian Murphy'],
    tags: ['War Drama', 'IMAX'],
  },
  {
    title: 'Avengers: Endgame',
    type: 'movie',
    year: 2019,
    duration: 10860,
    rating: 'PG-13',
    imdb: 8.4,
    director: 'Anthony & Joe Russo',
    language: 'English',
    industry: 'Hollywood',
    plan: 'standard',
    trending: 92.8,
    cats: ['hollywood', 'action-espionage', 'sci-fi-fantasy'],
    synopsis: 'After the devastating events of Infinity War, the remaining Avengers assemble once more to reverse Thanos’s actions and restore balance.',
    cast: ['Robert Downey Jr.', 'Chris Evans', 'Scarlett Johansson'],
    tags: ['Superhero', 'Blockbuster'],
  },
];

// Additional 47 real movies across Bollywood, South Indian, and Hollywood to exceed 60 movies
const MORE_MOVIES: Array<[string, number, string, string, 'Bollywood' | 'South Indian' | 'Hollywood', number, string, string]> = [
  ['3 Idiots', 2009, 'Hindi', 'Rajkumar Hirani', 'Bollywood', 8.4, 'bollywood', 'basic'],
  ['Dangal', 2016, 'Hindi', 'Nitesh Tiwari', 'Bollywood', 8.3, 'bollywood', 'basic'],
  ['Andhadhun', 2018, 'Hindi', 'Sriram Raghavan', 'Bollywood', 8.2, 'crime-thriller', 'basic'],
  ['Tumbbad', 2018, 'Hindi', 'Rahi Anil Barve', 'Bollywood', 8.2, 'horror-mystery', 'standard'],
  ['Gangs of Wasseypur', 2012, 'Hindi', 'Anurag Kashyap', 'Bollywood', 8.2, 'crime-thriller', 'standard'],
  ['Zindagi Na Milegi Dobara', 2011, 'Hindi', 'Zoya Akhtar', 'Bollywood', 8.2, 'prestige-drama', 'basic'],
  ['Uri: The Surgical Strike', 2019, 'Hindi', 'Aditya Dhar', 'Bollywood', 8.2, 'action-espionage', 'basic'],
  ['Shershaah', 2021, 'Hindi', 'Vishnuvardhan', 'Bollywood', 8.3, 'prestige-drama', 'basic'],
  ['Sardar Udham', 2021, 'Hindi', 'Shoojit Sircar', 'Bollywood', 8.4, 'prestige-drama', 'standard'],
  ['Bajrangi Bhaijaan', 2015, 'Hindi', 'Kabir Khan', 'Bollywood', 8.1, 'bollywood', 'basic'],
  ['PK', 2014, 'Hindi', 'Rajkumar Hirani', 'Bollywood', 8.1, 'bollywood', 'basic'],
  ['War', 2019, 'Hindi', 'Siddharth Anand', 'Bollywood', 6.6, 'action-espionage', 'standard'],
  ['Fighter', 2024, 'Hindi', 'Siddharth Anand', 'Bollywood', 6.4, 'action-espionage', 'standard'],
  ['Tiger 3', 2023, 'Hindi', 'Maneesh Sharma', 'Bollywood', 6.0, 'action-espionage', 'basic'],
  ['Laapataa Ladies', 2024, 'Hindi', 'Kiran Rao', 'Bollywood', 8.4, 'prestige-drama', 'basic'],
  ['Kill', 2024, 'Hindi', 'Nikhil Nagesh Bhat', 'Bollywood', 7.6, 'action-espionage', 'ultra'],
  ['Munjya', 2024, 'Hindi', 'Aditya Sarpotdar', 'Bollywood', 6.6, 'horror-mystery', 'basic'],
  ['KGF: Chapter 1', 2018, 'Kannada', 'Prashanth Neel', 'South Indian', 8.2, 'south-indian', 'basic'],
  ['Kaithi', 2019, 'Tamil', 'Lokesh Kanagaraj', 'South Indian', 8.4, 'south-indian', 'basic'],
  ['Ponniyin Selvan: I', 2022, 'Tamil', 'Mani Ratnam', 'South Indian', 7.6, 'south-indian', 'standard'],
  ['Ponniyin Selvan: II', 2023, 'Tamil', 'Mani Ratnam', 'South Indian', 7.4, 'south-indian', 'standard'],
  ['Ratsasan', 2018, 'Tamil', 'Ram Kumar', 'South Indian', 8.3, 'crime-thriller', 'basic'],
  ['Vikram Vedha', 2017, 'Tamil', 'Pushkar-Gayathri', 'South Indian', 8.2, 'crime-thriller', 'basic'],
  ['Jai Bhim', 2021, 'Tamil', 'T. J. Gnanavel', 'South Indian', 8.7, 'prestige-drama', 'basic'],
  ['Soorarai Pottru', 2020, 'Tamil', 'Sudha Kongara', 'South Indian', 8.7, 'prestige-drama', 'basic'],
  ['Amaran', 2024, 'Tamil', 'Rajkumar Periasamy', 'South Indian', 8.2, 'action-espionage', 'standard'],
  ['Maharaja', 2024, 'Tamil', 'Nithilan Saminathan', 'South Indian', 8.5, 'crime-thriller', 'standard'],
  ['Pushpa: The Rise', 2021, 'Telugu', 'Sukumar', 'South Indian', 7.6, 'south-indian', 'basic'],
  ['Devara: Part 1', 2024, 'Telugu', 'Koratala Siva', 'South Indian', 6.5, 'south-indian', 'standard'],
  ['Eega', 2012, 'Telugu', 'S. S. Rajamouli', 'South Indian', 7.7, 'sci-fi-fantasy', 'basic'],
  ['Hanu-Man', 2024, 'Telugu', 'Prasanth Varma', 'South Indian', 7.9, 'sci-fi-fantasy', 'standard'],
  ['Lucifer', 2019, 'Malayalam', 'Prithviraj Sukumaran', 'South Indian', 7.5, 'crime-thriller', 'basic'],
  ['Bramayugam', 2024, 'Malayalam', 'Rahul Sadasivan', 'South Indian', 7.9, 'horror-mystery', 'standard'],
  ['The Goat Life', 2024, 'Malayalam', 'Blessy', 'South Indian', 7.2, 'prestige-drama', 'standard'],
  ['Charlie 777', 2022, 'Kannada', 'Kiranraj K', 'South Indian', 8.7, 'prestige-drama', 'basic'],
  ['Tenet', 2020, 'English', 'Christopher Nolan', 'Hollywood', 7.3, 'sci-fi-fantasy', 'ultra'],
  ['The Prestige', 2006, 'English', 'Christopher Nolan', 'Hollywood', 8.5, 'crime-thriller', 'basic'],
  ['Top Gun: Maverick', 2022, 'English', 'Joseph Kosinski', 'Hollywood', 8.2, 'action-espionage', 'ultra'],
  ['John Wick: Chapter 4', 2023, 'English', 'Chad Stahelski', 'Hollywood', 7.7, 'action-espionage', 'standard'],
  ['Blade Runner 2049', 2017, 'English', 'Denis Villeneuve', 'Hollywood', 8.0, 'sci-fi-fantasy', 'ultra'],
  ['Arrival', 2016, 'English', 'Denis Villeneuve', 'Hollywood', 7.9, 'sci-fi-fantasy', 'basic'],
  ['Mad Max: Fury Road', 2015, 'English', 'George Miller', 'Hollywood', 8.1, 'action-espionage', 'standard'],
  ['Parasite', 2019, 'Korean', 'Bong Joon-ho', 'Hollywood', 8.5, 'crime-thriller', 'standard'],
  ['Joker', 2019, 'English', 'Todd Phillips', 'Hollywood', 8.4, 'prestige-drama', 'standard'],
  ['Spider-Man: Across the Spider-Verse', 2023, 'English', 'Joaquim Dos Santos', 'Hollywood', 8.6, 'sci-fi-fantasy', 'ultra'],
  ['Mission: Impossible - Dead Reckoning', 2023, 'English', 'Christopher McQuarrie', 'Hollywood', 7.7, 'action-espionage', 'standard'],
  ['Deadpool & Wolverine', 2024, 'English', 'Shawn Levy', 'Hollywood', 7.7, 'action-espionage', 'ultra'],
];

for (let i = 0; i < MORE_MOVIES.length; i++) {
  const [title, year, language, director, industry, imdb, cat, plan] = MORE_MOVIES[i];
  const primaryCat =
    industry === 'Bollywood' ? 'bollywood' : industry === 'South Indian' ? 'south-indian' : 'hollywood';
  MOVIES.push({
    title,
    type: 'movie',
    year,
    duration: 7800 + (i % 5) * 600,
    rating: imdb >= 8.2 ? 'UA' : 'PG-13',
    imdb,
    director,
    language,
    industry,
    plan: plan as 'basic' | 'standard' | 'ultra',
    featured: false,
    trending: Number((80 + ((i * 7) % 14) + (imdb - 6) * 0.5).toFixed(1)),
    cats: cat === primaryCat ? [primaryCat] : [primaryCat, cat],
    synopsis: `${title} (${year}) is a celebrated ${language} feature directed by ${director}, delivering standout performances, rich cinematography, and gripping storytelling.`,
    cast: ['Lead Ensemble', director],
    tags: [industry, language, `${year}`],
  });
}

// 22 Popular Web Series (Indian & Global)
const SERIES_DATA: Array<[string, number, string, string, 'Indian Web Series' | 'Global Series', number, string, string]> = [
  ['Mirzapur', 2018, 'Hindi', 'Karan Anshuman', 'Indian Web Series', 8.5, 'crime-thriller', 'standard'],
  ['Sacred Games', 2018, 'Hindi', 'Vikramaditya Motwane', 'Indian Web Series', 8.5, 'crime-thriller', 'standard'],
  ['The Family Man', 2019, 'Hindi', 'Raj & DK', 'Indian Web Series', 8.7, 'action-espionage', 'basic'],
  ['Panchayat', 2020, 'Hindi', 'Deepak Kumar Mishra', 'Indian Web Series', 8.9, 'prestige-drama', 'basic'],
  ['Scam 1992: The Harshad Mehta Story', 2020, 'Hindi', 'Hansal Mehta', 'Indian Web Series', 9.2, 'prestige-drama', 'basic'],
  ['Farzi', 2023, 'Hindi', 'Raj & DK', 'Indian Web Series', 8.4, 'crime-thriller', 'standard'],
  ['Paatal Lok', 2020, 'Hindi', 'Avinash Arun', 'Indian Web Series', 8.1, 'crime-thriller', 'standard'],
  ['Asur', 2020, 'Hindi', 'Oni Sen', 'Indian Web Series', 8.5, 'horror-mystery', 'basic'],
  ['Special OPS', 2020, 'Hindi', 'Neeraj Pandey', 'Indian Web Series', 8.6, 'action-espionage', 'basic'],
  ['Kota Factory', 2019, 'Hindi', 'Raghav Subbu', 'Indian Web Series', 9.0, 'prestige-drama', 'basic'],
  ['Gullak', 2019, 'Hindi', 'Palash Vaswani', 'Indian Web Series', 9.1, 'prestige-drama', 'basic'],
  ['Breaking Bad', 2008, 'English', 'Vince Gilligan', 'Global Series', 9.5, 'crime-thriller', 'ultra'],
  ['Dark', 2017, 'German', 'Baran bo Odar', 'Global Series', 8.7, 'sci-fi-fantasy', 'standard'],
  ['Stranger Things', 2016, 'English', 'The Duffer Brothers', 'Global Series', 8.7, 'sci-fi-fantasy', 'standard'],
  ['The Boys', 2019, 'English', 'Eric Kripke', 'Global Series', 8.7, 'action-espionage', 'standard'],
  ['Succession', 2018, 'English', 'Jesse Armstrong', 'Global Series', 8.8, 'prestige-drama', 'ultra'],
  ['Chernobyl', 2019, 'English', 'Johan Renck', 'Global Series', 9.3, 'prestige-drama', 'basic'],
  ['Money Heist', 2017, 'Spanish', 'Álex Pina', 'Global Series', 8.2, 'crime-thriller', 'standard'],
  ['Severance', 2022, 'English', 'Ben Stiller', 'Global Series', 8.7, 'sci-fi-fantasy', 'ultra'],
  ['House of the Dragon', 2022, 'English', 'Ryan Condal', 'Global Series', 8.4, 'sci-fi-fantasy', 'ultra'],
  ['Peaky Blinders', 2013, 'English', 'Steven Knight', 'Global Series', 8.8, 'crime-thriller', 'standard'],
  ['True Detective', 2014, 'English', 'Nic Pizzolatto', 'Global Series', 8.9, 'horror-mystery', 'standard'],
];

const ALL_CONTENT: ContentSeed[] = [...MOVIES];
for (let i = 0; i < SERIES_DATA.length; i++) {
  const [title, year, language, director, industry, imdb, cat, plan] = SERIES_DATA[i];
  const primaryCat = industry === 'Indian Web Series' ? 'indian-web-series' : 'global-web-series';
  ALL_CONTENT.push({
    title,
    type: 'series',
    year,
    duration: 3000 + (i % 4) * 300,
    rating: 'TV-MA',
    imdb,
    director,
    language,
    industry,
    plan: plan as 'basic' | 'standard' | 'ultra',
    featured: false,
    trending: Number((88 + (imdb - 8) * 5).toFixed(1)),
    cats: [primaryCat, cat],
    synopsis: `${title} is an acclaimed ${language} streaming series created by ${director}, celebrated for gripping multi-episode arcs and standout performances.`,
    cast: ['Series Cast', director],
    tags: [industry, language, 'Web Series'],
  });
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function ensureSampleVideoFile(storageDir: string): string {
  const streamsDir = path.join(storageDir, 'streams');
  fs.mkdirSync(streamsDir, { recursive: true });
  const samplePath = path.join(streamsDir, 'streamsphere-sample.mp4');
  if (fs.existsSync(samplePath) && fs.statSync(samplePath).size > 1024) {
    return samplePath;
  }
  const ftyp = Buffer.from('00000018667479706d703432000000006d70343269736f6d', 'hex');
  const mdat = Buffer.from('000000106d6461740000000000000000', 'hex');
  fs.writeFileSync(samplePath, Buffer.concat([ftyp, mdat]));
  return samplePath;
}

function resolvePosterUrl(slug: string): string {
  const title = ALL_CONTENT.find((item) => slugify(item.title) === slug)?.title;
  const remote = title ? OFFICIAL_POSTERS[title] : undefined;
  if (remote && /^https:\/\/(upload\.wikimedia\.org|static\.tvmaze\.com|image\.tmdb\.org)\//.test(remote)) return remote;
  const jpgPath = path.join(env.MEDIA_STORAGE_DIR, 'artwork', `${slug}-poster.jpg`);
  if (fs.existsSync(jpgPath)) {
    return `${env.CDN_BASE_URL}/artwork/${slug}-poster.jpg`;
  }
  return `${env.CDN_BASE_URL}/artwork/${slug}-poster.svg`;
}

function resolveBackdropUrl(slug: string): string {
  const poster = resolvePosterUrl(slug);
  if (!poster.startsWith(env.CDN_BASE_URL)) return poster;
  const jpgPath = path.join(env.MEDIA_STORAGE_DIR, 'artwork', `${slug}-poster.jpg`);
  if (fs.existsSync(jpgPath)) {
    return `${env.CDN_BASE_URL}/artwork/${slug}-poster.jpg`;
  }
  return `${env.CDN_BASE_URL}/artwork/${slug}-backdrop.svg`;
}

// Existing local demo databases may predate the five-role workspaces.
const DEMO_ACCOUNTS = [
  { email: 'viewer@streamsphere.local', name: 'Aarav Sharma', role: 'viewer', envKey: 'DEMO_VIEWER_PASSWORD' },
  { email: 'basic@streamsphere.local', name: 'Diya Nair', role: 'viewer', envKey: 'DEMO_BASIC_PASSWORD' },
  { email: 'expired@streamsphere.local', name: 'Rohan Kulkarni', role: 'viewer', envKey: 'DEMO_EXPIRED_PASSWORD' },
  { email: 'editor@streamsphere.local', name: 'Meera Iyer', role: 'content_editor', envKey: 'DEMO_EDITOR_PASSWORD' },
  { email: 'mediaops@streamsphere.local', name: 'Vikram Menon', role: 'media_ops', envKey: 'DEMO_MEDIA_OPS_PASSWORD' },
  { email: 'support@streamsphere.local', name: 'Ananya Verma', role: 'subscription_support', envKey: 'DEMO_SUPPORT_PASSWORD' },
  { email: 'admin@streamsphere.local', name: 'Kabir Malhotra', role: 'admin', envKey: 'DEMO_ADMIN_PASSWORD' },
] as const;

function demoPassword(email: string): string {
  if (env.NODE_ENV !== 'production' && env.NODE_ENV !== 'staging') return 'StreamSphere#2026';
  const account = DEMO_ACCOUNTS.find((item) => item.email === email);
  const value = account && process.env[account.envKey];
  if (!value || value.length < 16 || value === 'StreamSphere#2026') {
    throw new Error('Configure a unique demo password (at least 16 characters) for ' + (account?.envKey ?? 'the demo account'));
  }
  return value;
}

function validateDemoPasswords(): void {
  if (env.NODE_ENV !== 'production' && env.NODE_ENV !== 'staging') return;
  const passwords = DEMO_ACCOUNTS.map((account) => demoPassword(account.email));
  if (new Set(passwords).size !== passwords.length) {
    throw new Error('Hosted demo accounts must use distinct passwords.');
  }
}

async function ensureMissingDemoAccounts(): Promise<void> {
  for (const account of DEMO_ACCOUNTS) {
    const existing = await query<{ role: string; password_hash: string }>(
      'SELECT role, password_hash FROM users WHERE email = $1', [account.email]
    );
    if (existing.rows[0]) {
      if (existing.rows[0].role !== account.role) {
        throw new Error('Demo account role mismatch: ' + account.email);
      }
      if ((env.NODE_ENV === 'production' || env.NODE_ENV === 'staging') &&
          await bcrypt.compare('StreamSphere#2026', existing.rows[0].password_hash)) {
        throw new Error('Rotate the existing local demo credential before hosting: ' + account.email);
      }
      continue;
    }
    const hash = await bcrypt.hash(demoPassword(account.email), 10);
    await query(
      `INSERT INTO users (id, email, password_hash, full_name, role, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE) ON CONFLICT (email) DO NOTHING`,
      [uuidv4(), account.email, hash, account.name, account.role]
    );
  }
}

export async function runSeed(): Promise<void> {
  validateDemoPasswords();
  await runMigrations();

  const existingDhurandhar = await query<{ id: string; poster_url: string }>(
    `SELECT id, poster_url FROM content WHERE slug = 'dhurandhar' LIMIT 1`
  );
  if (existingDhurandhar.rows[0]) {
    // Refresh seeded fallback artwork without replacing editor-uploaded posters.
    for (const item of ALL_CONTENT) {
      const slug = slugify(item.title);
      const poster = resolvePosterUrl(slug);
      const backdrop = resolveBackdropUrl(slug);
      await query(
        `UPDATE content SET poster_url = $2, backdrop_url = CASE WHEN backdrop_url LIKE '%/cdn/artwork/%' OR backdrop_url IS NULL THEN $3 ELSE backdrop_url END
          WHERE slug = $1 AND poster_url LIKE '%/cdn/artwork/%'`,
        [slug, poster, backdrop]
      );
    }
    ensureArtworkAssets(
      env.MEDIA_STORAGE_DIR,
      ALL_CONTENT.map((c, idx) => ({
        slug: slugify(c.title),
        title: c.title,
        type: c.type,
        year: c.year,
        rating: c.rating,
        language: c.language,
        industry: c.industry,
        director: c.director,
        imdb: c.imdb,
        idx,
      })),
      false
    );
    ensureSampleVideoFile(env.MEDIA_STORAGE_DIR);
    await ensureMissingDemoAccounts();
    await ensureRoleModuleSeeds();
    return;
  }

  // Upgrade path: if DB had old fictional catalog, replace catalog/categories while preserving users
  const existingUsersCount = await query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users');
  const hasUsers = Number(existingUsersCount.rows[0]?.count ?? 0) > 0;

  ensureArtworkAssets(
    env.MEDIA_STORAGE_DIR,
    ALL_CONTENT.map((c, idx) => ({
      slug: slugify(c.title),
      title: c.title,
      type: c.type,
      year: c.year,
      rating: c.rating,
      language: c.language,
      industry: c.industry,
      director: c.director,
      imdb: c.imdb,
      idx,
    })),
    true
  );
  ensureSampleVideoFile(env.MEDIA_STORAGE_DIR);

  if (hasUsers) await ensureMissingDemoAccounts();

  await withTransaction(async (tx) => {
    let viewerId: string;
    let editorId: string;
    let adminId: string;

    if (!hasUsers) {
      const users = [
        { id: uuidv4(), email: 'viewer@streamsphere.local', name: 'Aarav Sharma', role: 'viewer' },
        { id: uuidv4(), email: 'basic@streamsphere.local', name: 'Diya Nair', role: 'viewer' },
        { id: uuidv4(), email: 'expired@streamsphere.local', name: 'Rohan Kulkarni', role: 'viewer' },
        { id: uuidv4(), email: 'editor@streamsphere.local', name: 'Meera Iyer', role: 'content_editor' },
        { id: uuidv4(), email: 'mediaops@streamsphere.local', name: 'Vikram Menon', role: 'media_ops' },
        { id: uuidv4(), email: 'support@streamsphere.local', name: 'Ananya Verma', role: 'subscription_support' },
        { id: uuidv4(), email: 'admin@streamsphere.local', name: 'Kabir Malhotra', role: 'admin' },
      ];
      for (const u of users) {
        await tx.query(
          `INSERT INTO users (id, email, password_hash, full_name, role, is_active)
           VALUES ($1, $2, $3, $4, $5, TRUE)`,
          [u.id, u.email, await bcrypt.hash(demoPassword(u.email), 10), u.name, u.role]
        );
      }
      viewerId = users[0].id;
      editorId = users[3].id;
      adminId = users[6].id;

      // Seed 3 INR Subscription Plans: ₹149, ₹299, ₹499
      const plans = [
        {
          id: uuidv4(),
          code: 'basic',
          name: 'StreamSphere Basic',
          description: 'Ad-free 720p HD streaming across Bollywood, South Indian, and Hollywood titles.',
          price_cents: 14900,
          max_devices: 1,
          max_quality: '720p',
          features: ['720p HD Streaming', '1 Concurrent Device', 'Unlimited Watchlists', 'Cancel Anytime'],
        },
        {
          id: uuidv4(),
          code: 'standard',
          name: 'StreamSphere Standard',
          description: 'Full 1080p HD cinema quality on 2 concurrent devices with custom playlists.',
          price_cents: 29900,
          max_devices: 2,
          max_quality: '1080p',
          features: ['1080p Full HD', '2 Concurrent Devices', 'Custom Playlists & Sharing', 'Priority New Releases'],
        },
        {
          id: uuidv4(),
          code: 'ultra',
          name: 'StreamSphere Ultra 4K',
          description: '4K Ultra HD + HDR across 4 devices with early premiere access and VIP support.',
          price_cents: 49900,
          max_devices: 4,
          max_quality: '4K',
          features: ['4K Ultra HD + HDR', '4 Concurrent Devices', 'Director Cuts & Trailers', 'Dedicated VIP Support'],
        },
      ];

      for (const p of plans) {
        await tx.query(
          `INSERT INTO subscription_plans (id, code, name, description, price_cents, billing_interval, max_concurrent_devices, max_quality, features)
           VALUES ($1, $2, $3, $4, $5, 'month', $6, $7, $8::jsonb)`,
          [p.id, p.code, p.name, p.description, p.price_cents, p.max_devices, p.max_quality, JSON.stringify(p.features)]
        );
      }

      const now = new Date();
      const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const past10Days = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
      const past40Days = new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000);

      // viewer -> ultra (₹499)
      const sub1 = uuidv4();
      await tx.query(
        `INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end, idempotency_key)
         VALUES ($1, $2, $3, 'active', $4, $5, $6)`,
        [sub1, users[0].id, plans[2].id, now, in30Days, `seed-sub-${users[0].id}`]
      );
      await tx.query(
        `INSERT INTO entitlements (id, user_id, subscription_id, max_devices, max_quality, status, valid_from, valid_until)
         VALUES ($1, $2, $3, 4, '4K', 'active', $4, $5)`,
        [uuidv4(), users[0].id, sub1, now, in30Days]
      );
      await tx.query(
        `INSERT INTO payment_transactions (id, user_id, subscription_id, amount_cents, currency, status, provider_tx_id, idempotency_key)
         VALUES ($1, $2, $3, 49900, 'INR', 'succeeded', $4, $5)`,
        [uuidv4(), users[0].id, sub1, `sp_tx_${uuidv4().slice(0, 12)}`, `seed-pay-${users[0].id}`]
      );

      // basic -> basic (₹149)
      const sub2 = uuidv4();
      await tx.query(
        `INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end, idempotency_key)
         VALUES ($1, $2, $3, 'active', $4, $5, $6)`,
        [sub2, users[1].id, plans[0].id, now, in30Days, `seed-sub-${users[1].id}`]
      );
      await tx.query(
        `INSERT INTO entitlements (id, user_id, subscription_id, max_devices, max_quality, status, valid_from, valid_until)
         VALUES ($1, $2, $3, 1, '720p', 'active', $4, $5)`,
        [uuidv4(), users[1].id, sub2, now, in30Days]
      );
      await tx.query(
        `INSERT INTO payment_transactions (id, user_id, subscription_id, amount_cents, currency, status, provider_tx_id, idempotency_key)
         VALUES ($1, $2, $3, 14900, 'INR', 'succeeded', $4, $5)`,
        [uuidv4(), users[1].id, sub2, `sp_tx_${uuidv4().slice(0, 12)}`, `seed-pay-${users[1].id}`]
      );

      // expired -> expired
      const sub3 = uuidv4();
      await tx.query(
        `INSERT INTO subscriptions (id, user_id, plan_id, status, current_period_start, current_period_end, idempotency_key)
         VALUES ($1, $2, $3, 'expired', $4, $5, $6)`,
        [sub3, users[2].id, plans[1].id, past40Days, past10Days, `seed-sub-${users[2].id}`]
      );
      await tx.query(
        `INSERT INTO entitlements (id, user_id, subscription_id, max_devices, max_quality, status, valid_from, valid_until)
         VALUES ($1, $2, $3, 2, '1080p', 'expired', $4, $5)`,
        [uuidv4(), users[2].id, sub3, past40Days, past10Days]
      );

      await tx.query(
        `INSERT INTO devices (id, user_id, device_fingerprint, device_name, device_type, os_name, browser_name, last_ip)
         VALUES ($1, $2, 'seed-web-chrome-01', 'Living Room 4K Smart TV', 'tv', 'Android TV', 'Chrome', '127.0.0.1')`,
        [uuidv4(), viewerId]
      );
    } else {
      // Upgrade existing catalog in-place
      const vRes = await tx.query<{ id: string }>(`SELECT id FROM users WHERE email = 'viewer@streamsphere.local' LIMIT 1`);
      const eRes = await tx.query<{ id: string }>(`SELECT id FROM users WHERE email = 'editor@streamsphere.local' LIMIT 1`);
      const aRes = await tx.query<{ id: string }>(`SELECT id FROM users WHERE email = 'admin@streamsphere.local' LIMIT 1`);
      viewerId = vRes.rows[0].id;
      editorId = eRes.rows[0].id;
      adminId = aRes.rows[0].id;

      await tx.query('DELETE FROM playlist_items');
      await tx.query('DELETE FROM watch_progress');
      await tx.query('DELETE FROM playback_sessions');
      await tx.query('DELETE FROM content_categories');
      await tx.query('DELETE FROM content');
      await tx.query('DELETE FROM categories');
      await tx.query(`UPDATE payment_transactions SET amount_cents = 49900, currency = 'INR' WHERE amount_cents = 2199`);
      await tx.query(`UPDATE payment_transactions SET amount_cents = 14900, currency = 'INR' WHERE amount_cents = 999`);
    }

    // Insert 10 Categories
    const catMap = new Map<string, string>();
    for (let i = 0; i < CATEGORIES.length; i++) {
      const cat = CATEGORIES[i];
      const id = uuidv4();
      catMap.set(cat.slug, id);
      await tx.query(
        `INSERT INTO categories (id, name, slug, description, accent_color, display_order)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, cat.name, cat.slug, cat.desc, cat.color, i + 1]
      );
    }

    // Insert 84 Real Titles (62 Movies + 22 Web Series)
    const contentIds: string[] = [];
    for (let i = 0; i < ALL_CONTENT.length; i++) {
      const c = ALL_CONTENT[i];
      const cid = uuidv4();
      contentIds.push(cid);
      const slug = slugify(c.title);

      await tx.query(
        `INSERT INTO content (
          id, title, slug, type, synopsis, release_year, duration_seconds,
          maturity_rating, imdb_rating, poster_url, backdrop_url, trailer_url, director,
          language, industry, cast_members, tags, required_plan_code, status, featured,
          trending_score, view_count, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17::jsonb,$18,'published',$19,$20,$21,$22)`,
        [
          cid,
          c.title,
          slug,
          c.type,
          c.synopsis,
          c.year,
          c.duration,
          c.rating,
          c.imdb,
          resolvePosterUrl(slug),
          resolveBackdropUrl(slug),
          `${env.CDN_BASE_URL}/streams/streamsphere-sample.mp4`,
          c.director,
          c.language,
          c.industry,
          JSON.stringify(c.cast),
          JSON.stringify(c.tags),
          c.plan,
          Boolean(c.featured),
          c.trending,
          15000 + (ALL_CONTENT.length - i) * 1450,
          editorId,
        ]
      );

      for (const catSlug of c.cats) {
        const catId = catMap.get(catSlug);
        if (catId) {
          await tx.query(
            `INSERT INTO content_categories (content_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [cid, catId]
          );
        }
      }

      const assetId = uuidv4();
      await tx.query(
        `INSERT INTO media_assets (id, content_id, original_filename, storage_key, mime_type, file_size_bytes, duration_seconds, width, height, status)
         VALUES ($1, $2, $3, $4, 'video/mp4', 1048576, $5, 1280, 720, 'ready')`,
        [assetId, cid, `${slug}.mp4`, 'streams/streamsphere-sample.mp4', c.duration]
      );

      for (const r of [
        { q: '480p', br: 1200 },
        { q: '720p', br: 2800 },
        { q: '1080p', br: 5500 },
      ]) {
        await tx.query(
          `INSERT INTO media_renditions (id, asset_id, quality, bitrate_kbps, storage_key, cdn_url, file_size_bytes, status)
           VALUES ($1, $2, $3, $4, $5, $6, 1048576, 'ready')`,
          [uuidv4(), assetId, r.q, r.br, 'streams/streamsphere-sample.mp4', `${env.CDN_BASE_URL}/streams/streamsphere-sample.mp4`]
        );
      }

      if (i < 8) {
        await tx.query(
          `INSERT INTO processing_jobs (id, asset_id, job_type, status, idempotency_key, attempt_count, result_payload, started_at, completed_at)
           VALUES ($1, $2, 'transcode', 'completed', $3, 1, '{"renditions":["480p","720p","1080p"]}'::jsonb, NOW(), NOW())`,
          [uuidv4(), assetId, `seed-job-${assetId}`]
        );
      }
    }

    // Seed Watch Progress & Playlists
    for (let i = 0; i < 8; i++) {
      const cid = contentIds[i];
      const dur = ALL_CONTENT[i].duration;
      const pos = Math.floor(dur * (0.22 + (i % 5) * 0.14));
      const pct = Number(((pos / dur) * 100).toFixed(2));
      await tx.query(
        `INSERT INTO watch_progress (id, user_id, content_id, position_seconds, duration_seconds, progress_percent, completed, last_watched_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() - ($8 || ' hours')::interval)`,
        [uuidv4(), viewerId, cid, pos, dur, pct, pct >= 90, String(i * 4)]
      );
    }

    if (!hasUsers) {
      const pl1 = uuidv4();
      const pl2 = uuidv4();
      await tx.query(
        `INSERT INTO playlists (id, user_id, name, description, is_public) VALUES ($1, $2, 'Indian Blockbusters', 'Must-watch Bollywood and South Indian hits.', TRUE)`,
        [pl1, viewerId]
      );
      await tx.query(
        `INSERT INTO playlists (id, user_id, name, description, is_public) VALUES ($1, $2, 'Nolan & Sci-Fi Vault', 'Mind-bending IMAX and sci-fi epics.', FALSE)`,
        [pl2, viewerId]
      );
      for (let i = 0; i < 4; i++) {
        await tx.query(`INSERT INTO playlist_items (id, playlist_id, content_id, position) VALUES ($1, $2, $3, $4)`, [
          uuidv4(),
          pl1,
          contentIds[i],
          i + 1,
        ]);
      }
    }

    await tx.query(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, request_id, metadata)
       VALUES ($1, $2, 'admin', 'CATALOG_UPGRADE_SEEDED', 'catalog', 'indian-ott-v2', 'seed-v2', '{"movies": 62, "series": 22, "currency": "INR"}'::jsonb)`,
      [uuidv4(), adminId]
    );
  });

  await ensureRoleModuleSeeds();
  console.log(`Seeded StreamSphere with ${ALL_CONTENT.length} real titles (62 movies + 22 web series) and INR pricing.`);
}

async function ensureRoleModuleSeeds() {
  const ticketCount = await query<{ count: string }>('SELECT COUNT(*)::text AS count FROM support_tickets');
  if (Number(ticketCount.rows[0]?.count ?? 0) === 0) {
    await query(
      `INSERT INTO support_tickets (id, customer_email, subject, category, priority, status, description)
       VALUES
         ($1, 'expired@streamsphere.local', 'Unable to stream after plan expiry', 'billing', 'high', 'open', 'Customer attempted to play Dhurandhar after Standard plan expired and needs renewal assistance.'),
         ($2, 'basic@streamsphere.local', 'Concurrent device limit reached on Smart TV', 'device_limit', 'medium', 'in_progress', 'Basic plan user wants to revoke an old browser session to stream on living room TV.'),
         ($3, 'viewer@streamsphere.local', 'Duplicate checkout charge inquiry', 'refund', 'low', 'resolved', 'Verified idempotency key prevented duplicate charge; customer confirmed receipt.')`,
      [uuidv4(), uuidv4(), uuidv4()]
    );
  }
  const settingsCount = await query<{ count: string }>('SELECT COUNT(*)::text AS count FROM platform_settings');
  if (Number(settingsCount.rows[0]?.count ?? 0) === 0) {
    await query(
      `INSERT INTO platform_settings (key, value, description)
       VALUES
         ('maintenance_mode', 'false', 'Enable read-only maintenance banner across viewer routes'),
         ('playback_token_ttl_seconds', '300', 'Signed playback JWT expiration window in seconds'),
         ('max_upload_size_mb', '100', 'Maximum media upload size permitted in Media Ops'),
         ('default_currency', 'INR', 'Platform billing and analytics display currency')`
    );
  }
}

if (require.main === module) {
  runSeed()
    .then(() => closeDatabase())
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
