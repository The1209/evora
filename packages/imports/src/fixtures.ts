import { FitBaseType, FitEncoder } from 'fit-file-parser/encoder';

/** Fichiers fabriqués pour les tests, qui reproduisent la structure des exports réels. */
const u8 = (number: number, value: number, baseType = FitBaseType.Uint8) => ({
  number,
  size: 1,
  baseType,
  value,
});
const u16 = (number: number, value: number) => ({
  number,
  size: 2,
  baseType: FitBaseType.Uint16,
  value,
});
const u32 = (number: number, value: number) => ({
  number,
  size: 4,
  baseType: FitBaseType.Uint32,
  value,
});
const s32 = (number: number, value: number) => ({
  number,
  size: 4,
  baseType: FitBaseType.Sint32,
  value,
});
const degrees = (value: number) => Math.round((value * 2 ** 31) / 180);

export function buildFit({
  startAt = '2024-05-01T16:00:00Z',
  minutes = 30,
  type = 4,
}: { startAt?: string; minutes?: number; type?: number } = {}): Uint8Array<ArrayBuffer> {
  const start = FitEncoder.toFitTimestamp(new Date(startAt));
  const encoder = new FitEncoder();
  encoder.writeMessage(0, [u8(0, type, FitBaseType.Enum), u16(1, 1), u32(4, start)]);
  const seconds = minutes * 60;
  for (let elapsed = 0; elapsed <= seconds; elapsed += 5) {
    encoder.writeMessage(20, [
      u32(253, start + elapsed),
      s32(0, degrees(45 + elapsed * 0.000025)),
      s32(1, degrees(5)),
      u16(2, Math.round((200 + elapsed / 60 + 500) * 5)),
      u8(3, elapsed < seconds / 2 ? 130 : 160),
      u32(5, elapsed * 280),
    ]);
  }
  encoder.writeMessage(18, [
    u32(253, start + seconds),
    u32(2, start),
    u8(5, 1, FitBaseType.Enum),
    u32(7, seconds * 1000),
    u32(8, seconds * 1000),
    u32(9, seconds * 280),
    u16(11, 400),
    u8(16, 145),
    u8(17, 162),
  ]);
  return new Uint8Array(encoder.close());
}

const record = (type: string, attributes: string) =>
  `<Record type="HK${type}" sourceVersion="1" device="&lt;&lt;HKDevice: 0x1>, name:Apple Watch&gt;" ${attributes}/>\n`;

const quantity = (
  type: string,
  source: string,
  value: number,
  unit: string,
  start: string,
  end = start,
) =>
  record(
    `QuantityTypeIdentifier${type}`,
    `sourceName="${source}" unit="${unit}" startDate="${start} +0200" endDate="${end} +0200" value="${value}"`,
  );

const sleep = (stage: string, source: string, start: string, end: string) =>
  record(
    'CategoryTypeIdentifierSleepAnalysis',
    `sourceName="${source}" startDate="${start} +0200" endDate="${end} +0200" value="HKCategoryValueSleepAnalysis${stage}"`,
  );

export const APPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!-- HealthKit Export Version: 14, l'apostrophe ne doit pas gêner -->
<!ELEMENT HealthData (ExportDate,Me)>
]>
<HealthData locale="fr_FR">
 <ExportDate value="2024-05-02 10:00:00 +0200"/>
${quantity('StepCount', 'iPhone d’Alex', 3000, 'count', '2024-05-01 08:00:00', '2024-05-01 08:30:00')}
${quantity('StepCount', 'Apple Watch', 2500, 'count', '2024-05-01 08:00:00', '2024-05-01 08:30:00')}
${quantity('StepCount', 'Apple Watch', 4000, 'count', '2024-05-01 18:00:00', '2024-05-01 18:30:00')}
${quantity('ActiveEnergyBurned', 'Apple Watch', 418.4, 'kJ', '2024-05-01 18:00:00')}
${quantity('RestingHeartRate', 'Apple Watch', 52, 'count/min', '2024-05-01 09:00:00')}
${quantity('HeartRateVariabilitySDNN', 'Apple Watch', 40, 'ms', '2024-05-01 03:00:00')}
${quantity('HeartRateVariabilitySDNN', 'Apple Watch', 50, 'ms', '2024-05-01 05:00:00')}
${quantity('BodyMass', 'RENPHO Health', 75.4, 'kg', '2024-05-01 07:10:00')}
${quantity('BodyFatPercentage', 'RENPHO Health', 0.182, '%', '2024-05-01 07:10:00')}
${quantity('DietaryEnergyConsumed', 'Virtuafood', 2092, 'kJ', '2024-05-01 12:30:00')}
${quantity('DietaryProtein', 'Virtuafood', 35, 'g', '2024-05-01 12:30:00')}
${quantity('DietaryCarbohydrates', 'Virtuafood', 60.04, 'g', '2024-05-01 12:30:00')}
${quantity('DietaryFatTotal', 'Virtuafood', 12, 'g', '2024-05-01 12:30:00')}
${quantity('DietaryEnergyConsumed', 'Virtuafood', 700, 'kcal', '2024-05-01 19:30:00')}
${quantity('DietaryProtein', 'Virtuafood', 40000, 'mg', '2024-05-01 19:30:00')}
${quantity('DietaryEnergyConsumed', 'Autre journal', 300, 'kcal', '2024-05-01 12:30:00')}
 <Correlation type="HKCorrelationTypeIdentifierFood" sourceName="Virtuafood" startDate="2024-05-01 12:30:00 +0200" endDate="2024-05-01 12:30:00 +0200">
  <MetadataEntry key="HKFoodType" value="Riz"/>
${quantity('DietaryEnergyConsumed', 'Virtuafood', 2092, 'kJ', '2024-05-01 12:30:00')}
 </Correlation>
${sleep('InBed', 'iPhone d’Alex', '2024-04-30 22:00:00', '2024-05-01 07:30:00')}
${sleep('AsleepUnspecified', 'Connect', '2024-04-30 22:50:00', '2024-05-01 07:10:00')}
${sleep('AsleepCore', 'Apple Watch', '2024-04-30 23:00:00', '2024-05-01 02:00:00')}
${sleep('AsleepDeep', 'Apple Watch', '2024-05-01 01:30:00', '2024-05-01 03:00:00')}
${sleep('Awake', 'Apple Watch', '2024-05-01 03:00:00', '2024-05-01 03:10:00')}
${sleep('AsleepREM', 'Apple Watch', '2024-05-01 03:10:00', '2024-05-01 05:00:00')}
${sleep('AsleepCore', 'Apple Watch', '2024-05-01 14:00:00', '2024-05-01 14:25:00')}
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30" durationUnit="min" sourceName="Apple Watch" startDate="2024-05-01 18:00:10 +0200" endDate="2024-05-01 18:30:10 +0200">
  <MetadataEntry key="HKElevationAscended" value="3200 cm"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="350.4" unit="kcal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="5.02" unit="km"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="144.6" minimum="90" maximum="163" unit="count/min"/>
 </Workout>
</HealthData>`;

export const GARMIN_SLEEP = [
  {
    sleepStartTimestampGMT: '2024-04-30T21:05:00.0',
    sleepEndTimestampGMT: '2024-05-01T05:00:00.0',
    calendarDate: '2024-05-01',
    deepSleepSeconds: 5400,
    lightSleepSeconds: 14400,
    remSleepSeconds: 6000,
    awakeSleepSeconds: 900,
    averageRespiration: 13.5,
    awakeCount: 2,
    sleepScores: { overallScore: 81 },
  },
  { calendarDate: '2024-05-02', sleepStartTimestampGMT: '2024-05-01T21:00:00.0' },
];

export const GARMIN_DAYS = [
  {
    calendarDate: '2024-05-01',
    totalSteps: 9100,
    activeKilocalories: 640,
    bmrKilocalories: 1850,
    restingHeartRate: 51,
    allDayStress: { aggregatorList: [{ type: 'TOTAL', averageStressLevel: 28 }] },
    bodyBattery: {
      bodyBatteryStatList: [
        { bodyBatteryStatType: 'HIGHEST', statsValue: 88 },
        { bodyBatteryStatType: 'LOWEST', statsValue: 21 },
      ],
    },
  },
];

export const GARMIN_STATUS = [
  { calendarDate: '2024-05-01', metrics: [{ type: 'HRV', value: 61 }] },
];

export const RENPHO_CSV = `Time of Measurement,Weight(kg),BMI,Body Fat(%),Fat-free Body Weight(kg),Subcutaneous Fat(%),Visceral Fat,Body Water(%),Skeletal Muscle(%),Muscle Mass(kg),Bone Mass(kg),Protein(%),BMR(kcal),Metabolic Age,Remarks
"2024-05-01, 07:10:12",75.40,23.0,18.2,61.7,16,7,59.1,52.8,58.6,3.1,18.6,1700,30,"à jeun, matin"
"2024-05-02, 07:05:00",75.10,22.9,--,--,--,--,--,--,--,--,--,--,--,
`;

export const buildGpx = (creator = 'Garmin Connect') => `<?xml version="1.0"?>
<gpx creator="${creator}" xmlns:ns3="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
 <metadata><time>2020-01-01T00:00:00Z</time></metadata>
 <trk><name>Sortie &amp; côte</name><type>trail_running</type><trkseg>
${Array.from(
  { length: 60 },
  (_, index) => `<trkpt lat="${45 + index * 0.0005}" lon="5"><ele>${200 + index}</ele>
<time>${new Date(Date.UTC(2024, 4, 1, 16, 0, index * 20)).toISOString()}</time>
<extensions><ns3:TrackPointExtension><ns3:hr>${140 + (index % 2)}</ns3:hr></ns3:TrackPointExtension></extensions></trkpt>`,
).join('\n')}
 </trkseg></trk></gpx>`;

export const TCX = `<TrainingCenterDatabase><Activities><Activity Sport="Biking">
<Id>2024-05-01T16:00:00Z</Id><Lap StartTime="2024-05-01T16:00:00Z"><TotalTimeSeconds>110</TotalTimeSeconds>
<DistanceMeters>1000</DistanceMeters><Calories>40</Calories><AverageHeartRateBpm><Value>99</Value></AverageHeartRateBpm><Track>
<Trackpoint><Time>2024-05-01T16:00:00Z</Time><DistanceMeters>0</DistanceMeters><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>
<Trackpoint><Time>2024-05-01T16:01:00Z</Time><DistanceMeters>500</DistanceMeters><HeartRateBpm><Value>130</Value></HeartRateBpm></Trackpoint>
<Trackpoint><Time>2024-05-01T16:02:00Z</Time><DistanceMeters>1000</DistanceMeters><HeartRateBpm><Value>140</Value></HeartRateBpm></Trackpoint>
</Track></Lap><Creator><Name>Suunto 9</Name></Creator></Activity></Activities></TrainingCenterDatabase>`;
