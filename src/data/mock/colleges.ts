import type { College } from '@/types'

// Official 40 Hifz Colleges from THANAFUS Pre-Finale College List (Gateways 1, 2 & 3)
// Each college has an ordered DSAHFZ001..DSAHFZ040 username and unique random numeric password.
const COLLEGE_SEEDS: Array<[string, string, string, string, string, string, string]> = [
  ['Darul Furqan Islamic Academy Kakkad', 'Darul Furqan', 'Kakkad', 'Gateway 1 · Azhiyur', '#1E2A78', 'DSAHFZ001', '132520'],
  ['Darurahma Hifz College-Mankadavu', 'Darurahma', 'Mankadavu', 'Gateway 1 · Azhiyur', '#E85432', 'DSAHFZ002', '957437'],
  ['Nusrathul Islam Thahfeezul Quran College Onjiyam', 'Nusrathul Islam', 'Onjiyam', 'Gateway 1 · Azhiyur', '#1D9FD8', 'DSAHFZ003', '178166'],
  ['Nurul Islam Hifz College Beenachi', 'Nurul Islam B.', 'Beenachi', 'Gateway 1 · Azhiyur', '#F5A623', 'DSAHFZ004', '703660'],
  ['Al Ihsan Hifz College Karuvanpoyl', 'Al Ihsan', 'Karuvanpoyl', 'Gateway 1 · Azhiyur', '#1E2A78', 'DSAHFZ005', '784170'],
  ['Shamsul Ulama Hifzul Quran Academy Pothamkandam', 'Shamsul Ulama P.', 'Pothamkandam', 'Gateway 1 · Azhiyur', '#E85432', 'DSAHFZ006', '762343'],
  ['Zainiyya Hifzul Quran College Memattupara, Vengara', 'Zainiyya', 'Vengara', 'Gateway 1 · Azhiyur', '#1D9FD8', 'DSAHFZ007', '334166'],
  ['Nurul Islam Hifz College Kanjirode', 'Nurul Islam K.', 'Kanjirode', 'Gateway 1 · Azhiyur', '#F5A623', 'DSAHFZ008', '920306'],
  ['CH Memorial Thahfeelul Quran College Nadakkavu', 'CH Memorial', 'Nadakkavu', 'Gateway 1 · Azhiyur', '#1E2A78', 'DSAHFZ009', '204494'],
  ['Thanveerul Islam Hifz College Villyapalli', 'Thanveerul Islam', 'Villyapalli', 'Gateway 1 · Azhiyur', '#E85432', 'DSAHFZ010', '211342'],
  ['Darussalam Thahfeezul Quran College Azhiyur', 'Darussalam Azhiyur', 'Azhiyur', 'Gateway 1 · Azhiyur', '#1D9FD8', 'DSAHFZ011', '145036'],
  ['Shamsul Ulama Edu Zone Thahfeezul Quran College Chemmannur', 'Shamsul Ulama C.', 'Chemmannur', 'Gateway 1 · Azhiyur', '#F5A623', 'DSAHFZ012', '206739'],
  ['Ansar Moral and Research Center, Memunda, Vadakara', 'Ansar Memunda', 'Vadakara', 'Gateway 1 · Azhiyur', '#1E2A78', 'DSAHFZ013', '348291'],
  ['Umarali Shihab Thangal Memorial Hifz College Tirur', 'USTM Tirur', 'Tirur', 'Gateway 2 · Athinhal', '#E85432', 'DSAHFZ014', '192253'],
  ['Darussalam Thahfeelul Quran College Idiyangara', 'Darussalam Idiyangara', 'Idiyangara', 'Gateway 2 · Athinhal', '#1D9FD8', 'DSAHFZ015', '280871'],
  ['VMM Hifz College Palottupally', 'VMM Palottupally', 'Palottupally', 'Gateway 2 · Athinhal', '#F5A623', 'DSAHFZ016', '990656'],
  ['PMSAPT Memorial Hifz College Keezhur', 'PMSAPT Keezhur', 'Keezhur', 'Gateway 2 · Athinhal', '#1E2A78', 'DSAHFZ017', '290655'],
  ['K.K. Hazrath Memorial Thahfeezul Quran College Ambalavayal', 'KK Hazrath', 'Ambalavayal', 'Gateway 2 · Athinhal', '#E85432', 'DSAHFZ018', '802123'],
  ['C.H Muhammed Koya Memorial Thahfeezul Quran College Vadanappalli', 'CHMK Vadanappalli', 'Vadanappalli', 'Gateway 2 · Athinhal', '#1D9FD8', 'DSAHFZ019', '634951'],
  ['Darussalam Thahfeelul Quran College Koyilandy', 'Darussalam Koyilandy', 'Koyilandy', 'Gateway 2 · Athinhal', '#F5A623', 'DSAHFZ020', '714088'],
  ['Badriyya Hifz College Mudavanthery', 'Badriyya M.', 'Mudavanthery', 'Gateway 2 · Athinhal', '#1E2A78', 'DSAHFZ021', '603528'],
  ['AUM Hifz College Puvvattu Parambu', 'AUM Hifz', 'Puvvattu Parambu', 'Gateway 2 · Athinhal', '#E85432', 'DSAHFZ022', '936147'],
  ['PPIMM Academy Pullalur', 'PPIMM Pullalur', 'Pullalur', 'Gateway 2 · Athinhal', '#1D9FD8', 'DSAHFZ023', '946467'],
  ['Al Huda Hifz College Pathiyarakkara', 'Al Huda', 'Pathiyarakkara', 'Gateway 2 · Athinhal', '#F5A623', 'DSAHFZ024', '678130'],
  ['Khaleefa Abubakker Sidheeque (R) Hifzul Quran College Erumad', 'Khaleefa Erumad', 'Erumad', 'Gateway 2 · Athinhal', '#1E2A78', 'DSAHFZ025', '843023'],
  ['Jalal Masthan Sayyid Muhammad Moula Thahfeezul Quran College Bunder Manglore', 'Jalal Masthan', 'Mangalore', 'Gateway 2 · Athinhal', '#E85432', 'DSAHFZ026', '887201'],
  ['P Ahamed Kutty Musliyar Memorial Hifz College Pullara', 'PAKM Pullara', 'Pullara', 'Gateway 3 · Alakkode', '#1D9FD8', 'DSAHFZ027', '204535'],
  ['Sayyid Muhammed Ali Shihab Thangal Memorial Hifz College Neerchal', 'SMAST Neerchal', 'Neerchal', 'Gateway 3 · Alakkode', '#F5A623', 'DSAHFZ028', '118844'],
  ['Darussalam Thahfeelul Quran College Varakkal', 'Darussalam Varakkal', 'Varakkal', 'Gateway 3 · Alakkode', '#1E2A78', 'DSAHFZ029', '689127'],
  ['Thameemul Answari Thahfeelul Quran College Parappalli', 'Thameemul Answari', 'Parappalli', 'Gateway 3 · Alakkode', '#E85432', 'DSAHFZ030', '911925'],
  ['Nurul Quran Hifz College Kadiyangad', 'Nurul Quran', 'Kadiyangad', 'Gateway 3 · Alakkode', '#1D9FD8', 'DSAHFZ031', '752205'],
  ['Sayyid Kunjikkoya Thangal Hifz College Ponmundam', 'SKT Ponmundam', 'Ponmundam', 'Gateway 3 · Alakkode', '#F5A623', 'DSAHFZ032', '867896'],
  ['Sayid Muhammed Maula Quran Academy Mattemmal', 'SMM Mattemmal', 'Mattemmal', 'Gateway 3 · Alakkode', '#1E2A78', 'DSAHFZ033', '137872'],
  ['Shamsul Ulama Academy Parampayi', 'Shamsul Ulama P.Y.', 'Parampayi', 'Gateway 3 · Alakkode', '#E85432', 'DSAHFZ034', '963001'],
  ['Al Roula Hifzul Quran College Eramangalam', 'Al Roula', 'Eramangalam', 'Gateway 3 · Alakkode', '#1D9FD8', 'DSAHFZ035', '819095'],
  ['KP Mariyoma Memorial Darussalam Thahfeelul Quran College Elankammal', 'KPMM Elankammal', 'Elankammal', 'Gateway 3 · Alakkode', '#F5A623', 'DSAHFZ036', '111815'],
  ['17 Shuhada Hifz College Ramanthali', '17 Shuhada', 'Ramanthali', 'Gateway 3 · Alakkode', '#1E2A78', 'DSAHFZ037', '749594'],
  ['Ihya Ulumudheen Hifz College Alakkode', 'Ihya Alakkode', 'Alakkode', 'Gateway 3 · Alakkode', '#E85432', 'DSAHFZ038', '749681'],
  ['Badriya Thahfeezul Quran College Narath', 'Badriya Narath', 'Narath', 'Gateway 3 · Alakkode', '#1D9FD8', 'DSAHFZ039', '371370'],
  ['Sayyid Mohammed Attakkoya Thangal Al-Bukhari Quran Study Centre', 'Al-Bukhari Study Centre', 'Calicut', 'Gateway 3 · Alakkode', '#F5A623', 'DSAHFZ040', '277741'],
]

// Ranks are gateway-wise: every gateway has its own #1, so the seed numbers colleges
// inside their own gateway instead of across the full list.
const seedRankInGateway = new Map<string, number>()

export const INITIAL_COLLEGES: College[] = COLLEGE_SEEDS.map((seed, idx) => {
  const num = idx + 1
  const code = `COL-${String(num).padStart(2, '0')}`
  const gateway = seed[3]
  const gatewayRank = (seedRankInGateway.get(gateway) ?? 0) + 1
  seedRankInGateway.set(gateway, gatewayRank)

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
    username: seed[5],
    password: seed[6],
    status: 'approved' as College['status'],
    crestColor: seed[4],
    accentColor: '#F5A623',
    earnedPoints: 0,
    penaltyPoints: 0,
    totalPoints: 0,
    rank: gatewayRank,
    previousRank: gatewayRank,
    goldMedals: 0,
    silverMedals: 0,
    bronzeMedals: 0,
    entryLimit: 45,
    deadlineExtendedUntil: undefined,
  }
})
