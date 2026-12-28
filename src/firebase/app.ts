import {comparisonStaff,localRole,salesRole} from '../localCare'
import { initializeApp } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json'
export const app = localRole || salesRole
  ? initializeApp({projectId:'demo-kapt-local',apiKey:'demo',appId:'demo-local'}, comparisonStaff ? 'comparison-'+comparisonStaff : undefined)
  : initializeApp(firebaseConfig);
export const databaseId=firebaseConfig.firestoreDatabaseId
