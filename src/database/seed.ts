/**
 * Seeds sites (from legacy config.txt), lookup values and an admin user.
 * Run: npm run seed   (safe to re-run)
 * Default admin: admin / admin123  -> CHANGE THE PASSWORD after first login.
 */
import * as bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { Site } from '../site/entity/site.entity';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { User } from '../user/entity/user.entity';
import { Lookup } from '../lookup/entity/lookup.entity';

// From legacy/data/config.txt (active SITE= lines). State codes: GST state code of the site.
// TODO(verify): confirm each site's state code with the accounts team.
const SITES: { name: string; state: string; stateCode: string }[] = [
  { name: 'GODREJ ARDEN', state: 'Haryana', stateCode: '06' },
  { name: 'GODREJ AVENUE', state: 'Haryana', stateCode: '06' },
  { name: 'GODREJ CP', state: 'Haryana', stateCode: '06' },
  { name: 'SIRSA', state: 'Haryana', stateCode: '06' },
  { name: 'M3M CROWN', state: 'Haryana', stateCode: '06' },
  { name: 'M3M JACOB', state: 'Haryana', stateCode: '06' },
  { name: 'M3M CULLINAN', state: 'Haryana', stateCode: '06' },
  { name: 'TREVOC GURUGRAM', state: 'Haryana', stateCode: '06' },
  { name: 'VISHV UMIYADHAM AHMEDABAD', state: 'Gujarat', stateCode: '24' },
  { name: 'IIT JAMMU', state: 'Jammu & Kashmir', stateCode: '01' },
  { name: 'INVENTORY PROGRAM', state: 'Delhi', stateCode: '07' },
];

// Cleaned-up values seen in the legacy data / VBA drop-downs.
const LOOKUPS: Record<string, string[]> = {
  UNIT: [
    'NOS',
    'KGS',
    'MT',
    'CUM',
    'LTR',
    'BAGS',
    'MTR',
    'PAIR',
    'ROLL',
    'PKT',
    'SET',
    'PCS',
    'SQM',
    'SQFT',
    'YARD',
    'BOX',
    'RMT',
  ],
  ISSUE_TYPE: ['FREE ISSUE', 'CHARGEABLE ISSUE', 'RETURNABLE'],
  RETURN_TYPE: ['FREE ISSUE RETURN', 'CHARGEABLE ISSUE RETURN', 'RETURNABLE RETURN'],
  TRANSPORTATION_MODE: ['VEHICLE', 'BY HAND', 'PORTER', 'AUTO RIKSHAW', 'COURIER'],
  GST_RATE: ['0', '5', '12', '18', '28'],
  MATERIAL_HEAD: [
    'HARDWARE INVENTORY',
    'SAFETY',
    'RAW INVENTORY',
    'ELECTRICAL INVENTORY',
    'STEEL',
    'SPARE PARTS (P&M)',
    'SCAFFOLDING & SHUTTERING',
    'MISCELLANEOUS INVENTORY',
    'PLUMBING',
    'MIVAN',
    'PRINTING & STATIONERY',
    'RMC',
    'COMPANY ASSET',
  ],
};

async function main() {
  await dataSource.initialize();
  const siteRepo = dataSource.getRepository(Site);
  for (const site of SITES) {
    if (!(await siteRepo.exist({ where: { name: site.name } }))) {
      await siteRepo.save(siteRepo.create(site));
    }
  }
  const lookupRepo = dataSource.getRepository(Lookup);
  for (const [category, values] of Object.entries(LOOKUPS)) {
    for (const [index, value] of values.entries()) {
      await lookupRepo
        .createQueryBuilder()
        .insert()
        .values({ category, value, siteId: 0, sortOrder: index })
        .orIgnore()
        .execute();
    }
  }
  const userRepo = dataSource.getRepository(User);
  if (!(await userRepo.exist({ where: { username: 'admin' } }))) {
    await userRepo.save(
      userRepo.create({
        username: 'admin',
        passwordHash: await bcrypt.hash('admin123', 10),
        role: UserRole.ADMIN,
      }),
    );
    console.log('Created admin user: admin / admin123  (change it!)');
  }
  console.log('Seed complete');
  await dataSource.destroy();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
