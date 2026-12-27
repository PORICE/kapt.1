export async function seedVisitorPreview(db){
 if(process.env.GCLOUD_PROJECT!=='demo-kapt-local'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8188')throw Error('Local preview only')
 const event=(await db.doc('exhibitions/sales-preview-expo').get()).data()
 if(!event)throw Error('Run care:local first')
 for(const [id,company,stand] of [['visitor-preview','KAPT · Local preview','A14'],['visitor-second','KAPT · Second preview','B10']]){
  const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10)
  await db.doc('bookingProfiles/'+id).set({id,workspaceId:id,exhibitionId:event.id,exhibitionName:event.name,organiserUid:event.organiserUid,ownerUid:'local-preview',companyName:company,standNumber:stand,tagline:'Meet the team behind KAPT.',meetingLocation:'Hall A · Stand '+stand,durationMinutes:30,bufferMinutes:0,maxDailyBookings:10,availableDates:[day(1),day(2)],timeSlots:['10:00','11:00','14:00','15:00'],representatives:['KAPT'],bookingEnabled:true,qrEnabled:true})
 }
}
