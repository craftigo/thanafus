import type { College } from '@/types'

// Official 40 Hifz Colleges from THANAFUS Pre-Finale College List (Gateways 1, 2 & 3)
const COLLEGE_SEEDS: Array<[string, string, string, string, string]> = [
  // Gateway 1 @ Azhiyur (Dec 26)
  ['Darul Furqan Islamic Academy Kakkad', 'Darul Furqan', 'Kakkad', 'Gateway 1 · Azhiyur', '#1E2A78'],
  ['Darurahma Hifz College-Mankadavu', 'Darurahma', 'Mankadavu', 'Gateway 1 · Azhiyur', '#E85432'],
  ['Nusrathul Islam Thahfeezul Quran College Onjiyam', 'Nusrathul Islam', 'Onjiyam', 'Gateway 1 · Azhiyur', '#1D9FD8'],
  ['Nurul Islam Hifz College Beenachi', 'Nurul Islam B.', 'Beenachi', 'Gateway 1 · Azhiyur', '#F5A623'],
  ['Al Ihsan Hifz College Karuvanpoyl', 'Al Ihsan', 'Karuvanpoyl', 'Gateway 1 · Azhiyur', '#1E2A78'],
  ['Shamsul Ulama Hifzul Quran Academy Pothamkandam', 'Shamsul Ulama P.', 'Pothamkandam', 'Gateway 1 · Azhiyur', '#E85432'],
  ['Zainiyya Hifzul Quran College Memattupara, Vengara', 'Zainiyya', 'Vengara', 'Gateway 1 · Azhiyur', '#1D9FD8'],
  ['Nurul Islam Hifz College Kanjirode', 'Nurul Islam K.', 'Kanjirode', 'Gateway 1 · Azhiyur', '#F5A623'],
  ['CH Memorial Thahfeelul Quran College Nadakkavu', 'CH Memorial', 'Nadakkavu', 'Gateway 1 · Azhiyur', '#1E2A78'],
  ['Thanveerul Islam Hifz College Villyapalli', 'Thanveerul Islam', 'Villyapalli', 'Gateway 1 · Azhiyur', '#E85432'],
  ['Darussalam Thahfeezul Quran College Azhiyur', 'Darussalam Azhiyur', 'Azhiyur', 'Gateway 1 · Azhiyur', '#1D9FD8'],
  ['Shamsul Ulama Edu Zone Thahfeezul Quran College Chemmannur', 'Shamsul Ulama C.', 'Chemmannur', 'Gateway 1 · Azhiyur', '#F5A623'],
  ['Ansar Moral and Research Center, Memunda, Vadakara', 'Ansar Memunda', 'Vadakara', 'Gateway 1 · Azhiyur', '#1E2A78'],

  // Gateway 2 @ Athinhal (Jan 10)
  ['Umarali Shihab Thangal Memorial Hifz College Tirur', 'USTM Tirur', 'Tirur', 'Gateway 2 · Athinhal', '#E85432'],
  ['Darussalam Thahfeelul Quran College Idiyangara', 'Darussalam Idiyangara', 'Idiyangara', 'Gateway 2 · Athinhal', '#1D9FD8'],
  ['VMM Hifz College Palottupally', 'VMM Palottupally', 'Palottupally', 'Gateway 2 · Athinhal', '#F5A623'],
  ['PMSAPT Memorial Hifz College Keezhur', 'PMSAPT Keezhur', 'Keezhur', 'Gateway 2 · Athinhal', '#1E2A78'],
  ['K.K. Hazrath Memorial Thahfeezul Quran College Ambalavayal', 'KK Hazrath', 'Ambalavayal', 'Gateway 2 · Athinhal', '#E85432'],
  ['C.H Muhammed Koya Memorial Thahfeezul Quran College Vadanappalli', 'CHMK Vadanappalli', 'Vadanappalli', 'Gateway 2 · Athinhal', '#1D9FD8'],
  ['Darussalam Thahfeelul Quran College Koyilandy', 'Darussalam Koyilandy', 'Koyilandy', 'Gateway 2 · Athinhal', '#F5A623'],
  ['Badriyya Hifz College Mudavanthery', 'Badriyya M.', 'Mudavanthery', 'Gateway 2 · Athinhal', '#1E2A78'],
  ['AUM Hifz College Puvvattu Parambu', 'AUM Hifz', 'Puvvattu Parambu', 'Gateway 2 · Athinhal', '#E85432'],
  ['PPIMM Academy Pullalur', 'PPIMM Pullalur', 'Pullalur', 'Gateway 2 · Athinhal', '#1D9FD8'],
  ['Al Huda Hifz College Pathiyarakkara', 'Al Huda', 'Pathiyarakkara', 'Gateway 2 · Athinhal', '#F5A623'],
  ['Khaleefa Abubakker Sidheeque (R) Hifzul Quran College Erumad', 'Khaleefa Erumad', 'Erumad', 'Gateway 2 · Athinhal', '#1E2A78'],
  ['Jalal Masthan Sayyid Muhammad Moula Thahfeezul Quran College Bunder Manglore', 'Jalal Masthan', 'Mangalore', 'Gateway 2 · Athinhal', '#E85432'],

  // Gateway 3 @ Alakkode (Jan 17)
  ['P Ahamed Kutty Musliyar Memorial Hifz College Pullara', 'PAKM Pullara', 'Pullara', 'Gateway 3 · Alakkode', '#1D9FD8'],
  ['Sayyid Muhammed Ali Shihab Thangal Memorial Hifz College Neerchal', 'SMAST Neerchal', 'Neerchal', 'Gateway 3 · Alakkode', '#F5A623'],
  ['Darussalam Thahfeelul Quran College Varakkal', 'Darussalam Varakkal', 'Varakkal', 'Gateway 3 · Alakkode', '#1E2A78'],
  ['Thameemul Answari Thahfeelul Quran College Parappalli', 'Thameemul Answari', 'Parappalli', 'Gateway 3 · Alakkode', '#E85432'],
  ['Nurul Quran Hifz College Kadiyangad', 'Nurul Quran', 'Kadiyangad', 'Gateway 3 · Alakkode', '#1D9FD8'],
  ['Sayyid Kunjikkoya Thangal Hifz College Ponmundam', 'SKT Ponmundam', 'Ponmundam', 'Gateway 3 · Alakkode', '#F5A623'],
  ['Sayid Muhammed Maula Quran Academy Mattemmal', 'SMM Mattemmal', 'Mattemmal', 'Gateway 3 · Alakkode', '#1E2A78'],
  ['Shamsul Ulama Academy Parampayi', 'Shamsul Ulama P.Y.', 'Parampayi', 'Gateway 3 · Alakkode', '#E85432'],
  ['Al Roula Hifzul Quran College Eramangalam', 'Al Roula', 'Eramangalam', 'Gateway 3 · Alakkode', '#1D9FD8'],
  ['KP Mariyoma Memorial Darussalam Thahfeelul Quran College Elankammal', 'KPMM Elankammal', 'Elankammal', 'Gateway 3 · Alakkode', '#F5A623'],
  ['17 Shuhada Hifz College Ramanthali', '17 Shuhada', 'Ramanthali', 'Gateway 3 · Alakkode', '#1E2A78'],
  ['Ihya Ulumudheen Hifz College Alakkode', 'Ihya Alakkode', 'Alakkode', 'Gateway 3 · Alakkode', '#E85432'],
  ['Badriya Thahfeezul Quran College Narath', 'Badriya Narath', 'Narath', 'Gateway 3 · Alakkode', '#1D9FD8'],
  ['Sayyid Mohammed Attakkoya Thangal Al-Bukhari Quran Study Centre', 'Al-Bukhari Study Centre', 'Calicut', 'Gateway 3 · Alakkode', '#F5A623'],
]

export const INITIAL_COLLEGES: College[] = COLLEGE_SEEDS.map((seed, idx) => {
  const num = idx + 1
  const code = `COL-${String(num).padStart(2, '0')}`

  return {
    id: `col-${num}`,
    code,
    name: seed[0],
    shortName: seed[1],
    city: seed[2],
    district: seed[3],
    principal: '',
    leaderName: '',
    leaderEmail: '',
    status: 'approved' as College['status'],
    crestColor: seed[4],
    accentColor: '#F5A623',
    earnedPoints: 0,
    penaltyPoints: 0,
    totalPoints: 0,
    rank: num,
    previousRank: num,
    goldMedals: 0,
    silverMedals: 0,
    bronzeMedals: 0,
    entryLimit: 45,
    deadlineExtendedUntil: undefined,
  }
})
