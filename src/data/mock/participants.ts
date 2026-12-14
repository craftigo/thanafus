import type { AgeCategory, Participant } from '@/types'

const FIRST_NAMES = [
  'Aarav', 'Zainab', 'Muhammed', 'Fathima', 'Riyan', 'Ananya', 'Ishaan', 'Mariam',
  'Tariq', 'Diya', 'Nihal', 'Salma', 'Karthik', 'Nadia', 'Hamza', 'Lakshmi',
  'Suhail', 'Meera', 'Bilal', 'Aisha',
]

const LAST_NAMES = [
  'Kareem', 'Nair', 'Rahman', 'Menon', 'Siddiqui', 'Varma', 'Hussain', 'Pillai',
  'Basheer', 'Krishnan', 'Farooq', 'Iyer', 'Majeed', 'Nambiar', 'Shafi', 'Kurian',
]

const COURSES = [
  'B.A. Literature', 'B.F.A. Painting', 'B.Sc. Visual Media', 'B.A. History',
  'M.A. Performing Arts', 'B.Des. Communication', 'B.Com. Honours', 'B.Sc. Computer Science',
]

const AGE_CATS: AgeCategory[] = ['senior', 'junior', 'sub_junior', 'senior', 'general']

export const INITIAL_PARTICIPANTS: Participant[] = Array.from({ length: 60 }, (_, idx) => {
  const num = idx + 1
  const collegeIndex = (idx % 12) + 1
  const first = FIRST_NAMES[idx % FIRST_NAMES.length]
  const last = LAST_NAMES[(idx * 3) % LAST_NAMES.length]
  const fullName = `${first} ${last}`
  const gender = idx % 2 === 0 ? 'Male' : 'Female'
  const chestNumber = `TH-${String(100 + num)}`

  return {
    id: `part-${num}`,
    chestNumber,
    fullName,
    gender,
    dob: `200${(idx % 5) + 2}-0${(idx % 9) + 1}-1${idx % 9}`,
    phone: `+91 98000 ${String(10000 + num * 73).slice(0, 5)}`,
    email: `${first.toLowerCase()}.${last.toLowerCase()}${num}@demo.thanafus.edu`,
    collegeId: `col-${collegeIndex}`,
    course: COURSES[idx % COURSES.length],
    academicYear: ['1st Year', '2nd Year', '3rd Year', 'PG 1st Year'][idx % 4],
    ageCategory: AGE_CATS[idx % AGE_CATS.length],
    verified: idx % 9 !== 0,
    idCardUploaded: true,
    bonafideUploaded: idx % 7 !== 0,
    checkedIn: idx < 28,
    avatarSeed: `${first[0]}${last[0]}`,
    individualPoints: Math.max(0, 38 - (idx % 15) * 2),
  }
})
