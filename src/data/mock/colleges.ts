import type { College } from '@/types'

const COLLEGE_SEEDS: Array<[string, string, string, string, string]> = [
  ['Al-Qalam College of Arts & Letters', 'Al-Qalam', 'Kozhikode', 'Malabar', '#21443B'],
  ['Darul Hikma Institute of Humanities', 'Darul Hikma', 'Malappuram', 'Malabar', '#AD6246'],
  ['Crescent Valley Cultural Academy', 'Crescent Valley', 'Thrissur', 'Central', '#2B4C59'],
  ['Noorul Huda Fine Arts College', 'Noorul Huda', 'Kannur', 'Malabar', '#5B3A4E'],
  ['Marwah Liberal Arts & Media', 'Marwah Arts', 'Kochi', 'Ernakulam', '#344E41'],
  ['Sahyadri Heritage & Literature', 'Sahyadri', 'Palakkad', 'Central', '#6B4423'],
  ['Badruddin Memorial Arts College', 'Badruddin', 'Kasaragod', 'North', '#1E3A5F'],
  ['Zaitoon Classical & Performing Arts', 'Zaitoon', 'Tirur', 'Malabar', '#4A3B5C'],
  ['Miskiyah Academy of Design', 'Miskiyah', 'Kottayam', 'South', '#3D5A45'],
  ['Al-Fajr College of Performing Studies', 'Al-Fajr', 'Alappuzha', 'South', '#7A3E3E'],
  ['Qurtuba Institute of Aesthetics', 'Qurtuba', 'Perinthalmanna', 'Malabar', '#2E473B'],
  ['Baytul Ilm Cultural Centre', 'Baytul Ilm', 'Vatakara', 'Malabar', '#504136'],
  ['Safa College of Contemporary Arts', 'Safa Arts', 'Kollam', 'South', '#2A4D50'],
  ['Rawda Arts & Literature Guild', 'Rawda', 'Manjeri', 'Malabar', '#6E4B3A'],
  ['Minar Institute of Visual Culture', 'Minar', 'Thiruvananthapuram', 'South', '#243B55'],
  ['Ihsan Academy of Letters', 'Ihsan', 'Thalassery', 'North', '#3B5249'],
  ['Firdous College of Music & Theatre', 'Firdous', 'Ponnani', 'Malabar', '#5E3A4D'],
  ['Andalus Heritage Campus', 'Andalus', 'Wayanad', 'Highland', '#2C4A3E'],
  ['Kanzul Uloom Arts College', 'Kanzul Uloom', 'Kottakkal', 'Malabar', '#6B4C35'],
  ['Mawaddah Cultural Seminary', 'Mawaddah', 'Nilambur', 'Malabar', '#23424A'],
  ['Salsabeel Institute of Humanities', 'Salsabeel', 'Chavakkad', 'Central', '#483D5B'],
  ['Barakah College of Creative Media', 'Barakah', 'Idukki', 'Highland', '#325243'],
  ['Yaqeen Arts & Rhetoric College', 'Yaqeen', 'Kondotty', 'Malabar', '#6D4339'],
  ['Tawfiq Academy of Classical Studies', 'Tawfiq', 'Koyilandy', 'Malabar', '#274957'],
  ['Rihlah School of Fine Arts', 'Rihlah', 'Muvattupuzha', 'Ernakulam', '#4C4338'],
  ['Nidaa College of Cultural Heritage', 'Nidaa', 'Tanur', 'Malabar', '#2F4D3F'],
  ['Sadaf Institute of Performing Arts', 'Sadaf', 'Payyanur', 'North', '#5B3D4B'],
  ['Mashriq Arts & Digital Guild', 'Mashriq', 'Pathanamthitta', 'South', '#22444D'],
  ['Ghazali College of Philosophy & Arts', 'Ghazali', 'Feroke', 'Malabar', '#634636'],
  ['Kawakib Academy of Literature', 'Kawakib', 'Kodungallur', 'Central', '#2E4E46'],
  ['Shamsia Institute of Visual Design', 'Shamsia', 'Kanhangad', 'North', '#4F3E59'],
  ['Bayan College of Oratory & Drama', 'Bayan', 'Tirurangadi', 'Malabar', '#385441'],
  ['Amaanah Cultural College', 'Amaanah', 'Aluva', 'Ernakulam', '#6F493C'],
  ['Zuhoor Academy of Fine Letters', 'Zuhoor', 'Ottapalam', 'Central', '#264752'],
  ['Mizan Institute of Arts & Craft', 'Mizan', 'Pattambi', 'Central', '#4D453B'],
  ['Qalamoun Heritage College', 'Qalamoun', 'Koduvally', 'Malabar', '#2A4B40'],
  ['Lubna College of Performing Arts', 'Lubna', 'Kayamkulam', 'South', '#5F3C4A'],
  ['Sidrah Academy of Creative Arts', 'Sidrah', 'Kalpetta', 'Highland', '#25424B'],
  ['Wafa Institute of Humanities', 'Wafa', 'Valanchery', 'Malabar', '#674B38'],
  ['Anwarul Huda Arts Campus', 'Anwarul Huda', 'Chalakudy', 'Central', '#314F47'],
  ['Basirah College of Visual Studies', 'Basirah', 'Attingal', 'South', '#4B3E57'],
  ['Nooraniyah Cultural Academy', 'Nooraniyah', 'Kunnamkulam', 'Central', '#335340'],
  ['Hudhud Institute of Digital Arts', 'Hudhud', 'Perumbavoor', 'Ernakulam', '#6A463A'],
  ['Qiblah College of Classical Music', 'Qiblah', 'Shoranur', 'Central', '#294854'],
  ['Thamarah Arts & Literature', 'Thamarah', 'Mukkam', 'Malabar', '#534339'],
  ['Rayaan Academy of Theatre', 'Rayaan', 'Koothuparamba', 'North', '#2C4C42'],
  ['Maqasid College of Contemporary Craft', 'Maqasid', 'Cherthala', 'South', '#5D3B4C'],
  ['Sanaa Institute of Cultural Studies', 'Sanaa', 'Nadapuram', 'Malabar', '#24454E'],
  ['Iqra Heritage & Arts Campus', 'Iqra Campus', 'Pala', 'South', '#644936'],
  ['Mubeen College of Fine Arts', 'Mubeen', 'Guruvayur', 'Central', '#2F5046'],
]

export const INITIAL_COLLEGES: College[] = COLLEGE_SEEDS.map((seed, idx) => {
  const num = idx + 1
  const code = `COL-${String(num).padStart(2, '0')}`
  const earnedPoints = Math.max(45, 420 - idx * 7 + ((idx * 13) % 19))
  const penaltyPoints = idx === 1 ? 10 : idx === 4 ? 5 : idx === 8 ? 15 : 0
  const totalPoints = earnedPoints - penaltyPoints
  const rank = idx + 1
  const previousRank = idx === 0 ? 2 : idx === 1 ? 1 : idx === 3 ? 5 : idx === 4 ? 4 : rank

  return {
    id: `col-${num}`,
    code,
    name: seed[0],
    shortName: seed[1],
    city: seed[2],
    district: seed[3],
    principal: `Dr. ${['Abdul Rahman', 'Fathima Zahra', 'Muhammed Ali', 'Aisha Siddiqa', 'Haris Kareem', 'Nazeer Ahmed'][idx % 6]}`,
    leaderName: `${['Zaid', 'Hana', 'Riyan', 'Salma', 'Tariq', 'Nadia', 'Imran', 'Mariam'][idx % 8]} ${['K.', 'M.', 'P.', 'V.', 'T.'][idx % 5]}`,
    leaderEmail: `leader.${seed[1].toLowerCase().replace(/[^a-z]/g, '')}@demo.thanafus.edu`,
    status: (idx === 48 ? 'pending' : idx === 49 ? 'suspended' : 'approved') as College['status'],
    crestColor: seed[4],
    accentColor: '#D3AE72',
    earnedPoints,
    penaltyPoints,
    totalPoints,
    rank,
    previousRank,
    goldMedals: Math.max(0, 12 - Math.floor(idx / 3)),
    silverMedals: Math.max(0, 10 - Math.floor(idx / 4)),
    bronzeMedals: Math.max(1, 9 - Math.floor(idx / 5)),
    entryLimit: 45,
    deadlineExtendedUntil: idx === 2 ? '2026-12-20' : undefined,
  }
}).sort((a, b) => b.totalPoints - a.totalPoints).map((c, idx) => ({
  ...c,
  rank: idx + 1,
}))
