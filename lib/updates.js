export const releases=[
  'Visitor globe, widget gallery, traffic totals and the admin dashboard are available.',
  'Country rankings are now available on the statistics page.',
  'Mike can export per-map visitor locations as CSV.',
  'The dashboard now compares two consecutive 24-hour periods.',
  'The dashboard now identifies the busiest hour of the last seven days.',
  'Country filters are now available in the live visitor table.',
  'The dashboard now generates traffic reports for individual countries.'
];
export function report(total,hours,stage,connected){
  if(!connected)return ['Visitor storage is disconnected. The homepage is displaying sample data.'];
  const sum=a=>a.reduce((a,b)=>a+b,0);
  const last=hours.slice(-24);
  const lines=[total.toLocaleString('en-US')+' homepage visits in total. '+sum(last)+' in the latest 24 hourly buckets.'];
  if(stage>=3)lines.push('Previous 24 hourly buckets: '+sum(hours.slice(-48,-24))+'.');
  if(stage>=4&&sum(hours))lines.push('Busiest hourly bucket this week: '+Math.max(...hours)+' visits.');
  return lines;
}
