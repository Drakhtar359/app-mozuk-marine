import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Ship, CrewMember, ShipOwnerDetails } from './types/vessel';
import { AddShipModal } from './components/AddShipModal';
import { ShipOwnerModal } from './components/ShipOwnerModal';
import { ShipOwnerCard } from './components/ShipOwnerCard';
import { ShipList } from './components/ShipList';
import { VesselProfilePage } from './components/VesselProfilePage';
import { CompanyCrewList } from './components/CompanyCrewList';
import { CompanyProfilePage } from './components/CompanyProfilePage';
import { CompanyContactsPage } from './components/CompanyContactsPage';
import { DashboardView } from './components/DashboardView';
import { NotFoundPage } from './components/NotFoundPage';
import { DEFAULT_CREW_AVATARS, getCrewAvatarUrl } from './utils/crewAvatars';
import { formatDate, getTodayDDMMYYYY } from './utils/dateFormatter';
import { INITIAL_SHIP_EMISSIONS_DATA } from './lib/emissions/seedData';
import { INITIAL_SHIP_SPARES_DATA } from './lib/maintenance/seedSparesData';
import { Plus, Sun, Moon, ShieldCheck, Wrench, Users, FileCheck, Ship as ShipIcon, Building2, Globe, Phone, Edit, LogOut, LayoutDashboard, Anchor, PanelLeftClose, PanelLeftOpen, Contact, ChevronDown, BookOpen, Droplets, Gauge } from 'lucide-react';

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('mozuk_theme') as 'dark' | 'light') || 'light';
  });

  // Initial Master Company Crew State
  const initialCrewData: CrewMember[] = [
    // Unassigned / Standby Pool Crew Members
    {
      id: 'c-standby-1',
      name: 'Capt. David Sterling',
      role: 'Master / Captain',
      department: 'master',
      email: 'd.sterling@mozukmarine.com',
      phoneNumber: '+44 7911 123456',
      nationality: 'British',
      signOnDate: '01/09/2026',
      signOnLocation: 'London',
      dateOfBirth: '14/08/1972',
      passportNumber: 'GB-1102934',
      passportExpiry: '10/10/2031',
      seamanBookNo: 'SB-UK-99102',
      seamanBookExpiry: '15/05/2029',
      vesselHistory: [{ shipName: 'MOZUK MARINER', role: 'Master / Captain', startDate: '10/01/2024', endDate: '15/08/2026' }],
    },
    {
      id: 'c-standby-2',
      name: 'Mikhail Petrov',
      role: 'Second Engineer',
      department: 'engine',
      email: 'm.petrov@mozukmarine.com',
      phoneNumber: '+372 5123 4567',
      nationality: 'Estonian',
      signOnDate: '15/08/2026',
      signOnLocation: 'Tallinn',
      dateOfBirth: '20/03/1986',
      passportNumber: 'EE-8820194',
      passportExpiry: '12/12/2030',
      seamanBookNo: 'SB-EE-77201',
      seamanBookExpiry: '20/06/2028',
      vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Second Engineer', startDate: '15/02/2025', endDate: '01/08/2026' }],
    },
    {
      id: 'c-standby-3',
      name: 'Juan Dela Cruz',
      role: 'Able Seaman',
      department: 'deck',
      email: 'j.delacruz@mozukmarine.com',
      phoneNumber: '+63 917 123 4567',
      nationality: 'Filipino',
      signOnDate: '01/09/2026',
      signOnLocation: 'Manila',
      dateOfBirth: '11/11/1993',
      passportNumber: 'PH-5591029',
      passportExpiry: '18/09/2029',
      seamanBookNo: 'SB-PH-44910',
      seamanBookExpiry: '10/10/2027',
      vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Able Seaman', startDate: '01/03/2024', endDate: '10/08/2026' }],
    },
    {
      id: 'c-standby-4',
      name: 'Lars Oberg',
      role: 'Electro-Technical Officer (ETO)',
      department: 'engine',
      email: 'l.oberg@mozukmarine.com',
      phoneNumber: '+46 70 123 4567',
      nationality: 'Swedish',
      signOnDate: '10/09/2026',
      signOnLocation: 'Gothenburg',
      dateOfBirth: '05/06/1988',
      passportNumber: 'SE-3391029',
      passportExpiry: '22/01/2032',
      seamanBookNo: 'SB-SE-22910',
      seamanBookExpiry: '15/04/2028',
      vesselHistory: [{ shipName: 'MSC OSCAR', role: 'ETO', startDate: '10/05/2023', endDate: '20/07/2026' }],
    },

    // Assigned Crew Members
    { id: 'c1', name: 'Capt. Marcus Vance', role: 'Master / Captain', department: 'master', email: 'm.vance@mozukmarine.com', phoneNumber: '+44 7700 900077', nationality: 'British', dateOfBirth: '14/05/1975', passportNumber: 'GB-99482019', passportExpiry: '12/10/2030', seamanBookNo: 'SB-882109', seamanBookExpiry: '15/06/2028', signOnDate: '15/01/2026', signOnLocation: 'Rotterdam', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Master / Captain', startDate: '15/01/2026' }, { shipName: 'SIRIOS BULK II', role: 'Master / Captain', startDate: '15/01/2024', endDate: '30/08/2025' }, { shipName: 'MOZUK MARINER', role: 'Chief Officer', startDate: '10/02/2022', endDate: '15/11/2023' }] },
    { id: 'c3', name: 'Alexey Ivanov', role: 'Chief Officer', department: 'deck', email: 'a.ivanov@mozukmarine.com', phoneNumber: '+380 50 123 4567', nationality: 'Ukrainian', dateOfBirth: '22/08/1984', passportNumber: 'UA-7710294', passportExpiry: '18/04/2029', seamanBookNo: 'SB-UA-55201', seamanBookExpiry: '20/09/2027', signOnDate: '10/03/2026', signOnLocation: 'Antwerp', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Chief Officer', startDate: '10/03/2026' }, { shipName: 'MOZUK MARINER', role: 'Second Officer', startDate: '05/05/2023', endDate: '10/12/2024' }] },
    { id: 'c5', name: 'Kenji Sato', role: 'Second Officer', department: 'deck', email: 'k.sato@mozukmarine.com', phoneNumber: '+81 90 1234 5678', nationality: 'Japanese', dateOfBirth: '03/11/1990', passportNumber: 'JP-4491028', passportExpiry: '30/11/2031', seamanBookNo: 'SB-JP-99201', seamanBookExpiry: '10/01/2028', signOnDate: '12/05/2026', signOnLocation: 'Yokohama', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Second Officer', startDate: '12/05/2026' }, { shipName: 'EVER GIVEN', role: 'Third Officer', startDate: '15/01/2024', endDate: '20/12/2024' }] },
    { id: 'c6', name: 'Thomas Miller', role: 'Bosun', department: 'deck', email: 't.miller@mozukmarine.com', phoneNumber: '+63 918 765 4321', nationality: 'Filipino', dateOfBirth: '18/06/1982', passportNumber: 'PH-3392810', passportExpiry: '05/07/2028', seamanBookNo: 'SB-PH-11029', seamanBookExpiry: '12/12/2027', signOnDate: '01/04/2026', signOnLocation: 'Manila', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Bosun', startDate: '01/04/2026' }, { shipName: 'MOZUK MARINER', role: 'Able Seaman', startDate: '01/03/2021', endDate: '15/02/2023' }] },
    { id: 'c7', name: 'Jose Santos', role: 'Able Seaman', department: 'deck', email: 'j.santos@mozukmarine.com', phoneNumber: '+63 919 888 7777', nationality: 'Filipino', dateOfBirth: '09/09/1995', passportNumber: 'PH-8829104', passportExpiry: '14/02/2030', seamanBookNo: 'SB-PH-77291', seamanBookExpiry: '08/08/2029', signOnDate: '15/04/2026', signOnLocation: 'Manila', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Able Seaman', startDate: '15/04/2026' }, { shipName: 'SIRIOS BULK II', role: 'Ordinary Seaman', startDate: '10/05/2024', endDate: '20/12/2024' }] },
    { id: 'c2', name: 'Dimitrios Pappas', role: 'Chief Engineer', department: 'engine', email: 'd.pappas@mozukmarine.com', phoneNumber: '+30 691 234 5678', nationality: 'Greek', dateOfBirth: '07/03/1978', passportNumber: 'GR-1102938', passportExpiry: '25/09/2029', seamanBookNo: 'SB-GR-44910', seamanBookExpiry: '18/11/2027', signOnDate: '01/02/2026', signOnLocation: 'Piraeus', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Chief Engineer', startDate: '01/02/2026' }, { shipName: 'SIRIOS BULK II', role: 'Chief Engineer', startDate: '01/02/2024', endDate: '15/12/2024' }, { shipName: 'MSC OSCAR', role: 'Second Engineer', startDate: '01/06/2021', endDate: '10/01/2023' }] },
    { id: 'c4', name: 'Elena Rostova', role: 'Second Engineer', department: 'engine', email: 'e.rostova@mozukmarine.com', phoneNumber: '+372 555 1234', nationality: 'Estonian', dateOfBirth: '15/12/1988', passportNumber: 'EE-5592810', passportExpiry: '10/03/2032', seamanBookNo: 'SB-EE-33821', seamanBookExpiry: '05/05/2028', signOnDate: '05/04/2026', signOnLocation: 'Tallinn', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Second Engineer', startDate: '05/04/2026' }, { shipName: 'SIRIOS BULK II', role: 'Third Engineer', startDate: '10/01/2023', endDate: '20/11/2024' }] },
    { id: 'c8', name: 'Viktor Morozov', role: 'Third Engineer', department: 'engine', email: 'v.morozov@mozukmarine.com', phoneNumber: '+371 20 123 456', nationality: 'Latvian', dateOfBirth: '29/01/1992', passportNumber: 'LV-7739102', passportExpiry: '16/08/2030', seamanBookNo: 'SB-LV-88192', seamanBookExpiry: '19/02/2028', signOnDate: '01/05/2026', signOnLocation: 'Riga', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Third Engineer', startDate: '01/05/2026' }, { shipName: 'SIRIOS BULK II', role: 'Fourth Engineer', startDate: '15/04/2024', endDate: '10/01/2025' }] },
    { id: 'c9', name: 'Ahmed Hassan', role: 'Oiler / Motorman', department: 'engine', email: 'a.hassan@mozukmarine.com', phoneNumber: '+20 100 123 4567', nationality: 'Egyptian', dateOfBirth: '11/04/1994', passportNumber: 'EG-3301928', passportExpiry: '22/01/2029', seamanBookNo: 'SB-EG-55102', seamanBookExpiry: '14/04/2027', signOnDate: '20/05/2026', signOnLocation: 'Alexandria', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Oiler / Motorman', startDate: '20/05/2026' }, { shipName: 'MOZUK MARINER', role: 'Wiper', startDate: '05/02/2023', endDate: '30/11/2024' }] },
    { id: 'c10', name: 'Giuseppe Rossi', role: 'Chief Cook', department: 'kitchen', email: 'g.rossi@mozukmarine.com', phoneNumber: '+39 333 123 4567', nationality: 'Italian', dateOfBirth: '05/07/1980', passportNumber: 'IT-9920194', passportExpiry: '11/11/2031', seamanBookNo: 'SB-IT-22910', seamanBookExpiry: '01/09/2028', signOnDate: '15/02/2026', signOnLocation: 'Genoa', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Chief Cook', startDate: '15/02/2026' }, { shipName: 'MSC OSCAR', role: 'Second Cook', startDate: '10/03/2022', endDate: '15/01/2024' }] },
    { id: 'c11', name: 'Manny Pacquiao', role: 'Messman / Steward', department: 'kitchen', email: 'm.pacquiao@mozukmarine.com', phoneNumber: '+63 920 111 2222', nationality: 'Filipino', dateOfBirth: '17/12/1996', passportNumber: 'PH-4401928', passportExpiry: '28/02/2030', seamanBookNo: 'SB-PH-99210', seamanBookExpiry: '15/10/2029', signOnDate: '01/03/2026', signOnLocation: 'Manila', assignedShipId: 'ship-1', assignedShipName: 'SIRIOS BULK II', vesselHistory: [{ shipName: 'SIRIOS BULK II', role: 'Messman / Steward', startDate: '01/03/2026' }] },

    { id: 'c201', name: 'Capt. Alexander Wright', role: 'Master / Captain', department: 'master', email: 'a.wright@mozukmarine.com', phoneNumber: '+1 416 555 0192', nationality: 'Canadian', dateOfBirth: '21/04/1974', passportNumber: 'CA-8492011', passportExpiry: '19/08/2031', seamanBookNo: 'SB-CA-99301', seamanBookExpiry: '14/05/2029', signOnDate: '10/02/2026', signOnLocation: 'Vancouver', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Master / Captain', startDate: '10/02/2026' }, { shipName: 'MSC OSCAR', role: 'Master / Captain', startDate: '05/03/2023', endDate: '20/11/2025' }] },
    { id: 'c203', name: 'Carlos Mendez', role: 'Chief Officer', department: 'deck', email: 'c.mendez@mozukmarine.com', phoneNumber: '+63 917 555 8899', nationality: 'Filipino', dateOfBirth: '12/09/1985', passportNumber: 'PH-6729104', passportExpiry: '04/11/2030', seamanBookNo: 'SB-PH-58291', seamanBookExpiry: '22/07/2028', signOnDate: '15/03/2026', signOnLocation: 'Singapore', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Chief Officer', startDate: '15/03/2026' }, { shipName: 'SIRIOS BULK II', role: 'Second Officer', startDate: '10/06/2023', endDate: '18/12/2025' }] },
    { id: 'c204', name: 'Li Wei', role: 'Second Officer', department: 'deck', email: 'l.wei@mozukmarine.com', phoneNumber: '+86 138 0000 1122', nationality: 'Chinese', dateOfBirth: '28/02/1991', passportNumber: 'CN-5192837', passportExpiry: '15/05/2031', seamanBookNo: 'SB-CN-30192', seamanBookExpiry: '09/03/2029', signOnDate: '01/04/2026', signOnLocation: 'Shanghai', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Second Officer', startDate: '01/04/2026' }, { shipName: 'MOZUK MARINER', role: 'Third Officer', startDate: '12/01/2024', endDate: '30/11/2025' }] },
    { id: 'c202', name: 'Hiroshi Tanaka', role: 'Chief Engineer', department: 'engine', email: 'h.tanaka@mozukmarine.com', phoneNumber: '+81 90 9988 7766', nationality: 'Japanese', dateOfBirth: '19/07/1976', passportNumber: 'JP-7381920', passportExpiry: '28/10/2030', seamanBookNo: 'SB-JP-61029', seamanBookExpiry: '11/09/2028', signOnDate: '01/03/2026', signOnLocation: 'Yokohama', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Chief Engineer', startDate: '01/03/2026' }, { shipName: 'SIRIOS BULK II', role: 'Second Engineer', startDate: '01/04/2022', endDate: '15/10/2025' }] },
    { id: 'c205', name: 'Lars Hansen', role: 'Second Engineer', department: 'engine', email: 'l.hansen@mozukmarine.com', phoneNumber: '+45 20 12 34 56', nationality: 'Danish', dateOfBirth: '04/11/1987', passportNumber: 'DK-4910283', passportExpiry: '17/06/2031', seamanBookNo: 'SB-DK-82910', seamanBookExpiry: '03/04/2029', signOnDate: '20/03/2026', signOnLocation: 'Copenhagen', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Second Engineer', startDate: '20/03/2026' }, { shipName: 'MSC OSCAR', role: 'Third Engineer', startDate: '15/08/2023', endDate: '10/12/2025' }] },
    { id: 'c206', name: 'Francois Dubois', role: 'Chief Cook', department: 'kitchen', email: 'f.dubois@mozukmarine.com', phoneNumber: '+33 6 12 34 56 78', nationality: 'French', dateOfBirth: '23/05/1983', passportNumber: 'FR-9182736', passportExpiry: '09/12/2029', seamanBookNo: 'SB-FR-47182', seamanBookExpiry: '19/08/2028', signOnDate: '25/02/2026', signOnLocation: 'Marseille', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Chief Cook', startDate: '25/02/2026' }, { shipName: 'SIRIOS BULK II', role: 'Chief Cook', startDate: '10/02/2023', endDate: '05/11/2025' }] },
    { id: 'c207', name: 'Pedro Gomez', role: 'Messman', department: 'kitchen', email: 'p.gomez@mozukmarine.com', phoneNumber: '+63 915 444 3322', nationality: 'Filipino', dateOfBirth: '16/01/1996', passportNumber: 'PH-2938471', passportExpiry: '21/03/2031', seamanBookNo: 'SB-PH-74829', seamanBookExpiry: '14/01/2029', signOnDate: '10/03/2026', signOnLocation: 'Manila', assignedShipId: 'ship-2', assignedShipName: 'EVER GIVEN', vesselHistory: [{ shipName: 'EVER GIVEN', role: 'Messman', startDate: '10/03/2026' }] },

    { id: 'c301', name: 'Capt. Jean-Luc Picard', role: 'Master / Captain', department: 'master', email: 'jl.picard@mozukmarine.com', phoneNumber: '+33 1 42 68 55 00', nationality: 'French', dateOfBirth: '13/07/1971', passportNumber: 'FR-1701004', passportExpiry: '30/09/2031', seamanBookNo: 'SB-FR-17010', seamanBookExpiry: '25/06/2029', signOnDate: '20/01/2026', signOnLocation: 'Le Havre', assignedShipId: 'ship-3', assignedShipName: 'MSC OSCAR', vesselHistory: [{ shipName: 'MSC OSCAR', role: 'Master / Captain', startDate: '20/01/2026' }, { shipName: 'EVER GIVEN', role: 'Master / Captain', startDate: '01/05/2022', endDate: '15/10/2025' }] },
    { id: 'c303', name: 'William Riker', role: 'Chief Officer', department: 'deck', email: 'w.riker@mozukmarine.com', phoneNumber: '+1 212 555 0177', nationality: 'American', dateOfBirth: '19/08/1983', passportNumber: 'US-5839201', passportExpiry: '14/04/2030', seamanBookNo: 'SB-US-49201', seamanBookExpiry: '08/11/2028', signOnDate: '01/02/2026', signOnLocation: 'New York', assignedShipId: 'ship-3', assignedShipName: 'MSC OSCAR', vesselHistory: [{ shipName: 'MSC OSCAR', role: 'Chief Officer', startDate: '01/02/2026' }, { shipName: 'SIRIOS BULK II', role: 'Second Officer', startDate: '15/03/2023', endDate: '01/11/2025' }] },
    { id: 'c302', name: 'Sven Lindqvist', role: 'Chief Engineer', department: 'engine', email: 's.lindqvist@mozukmarine.com', phoneNumber: '+46 8 123 4567', nationality: 'Swedish', dateOfBirth: '08/10/1977', passportNumber: 'SE-6029384', passportExpiry: '12/07/2031', seamanBookNo: 'SB-SE-51920', seamanBookExpiry: '19/05/2029', signOnDate: '15/02/2026', signOnLocation: 'Gothenburg', assignedShipId: 'ship-3', assignedShipName: 'MSC OSCAR', vesselHistory: [{ shipName: 'MSC OSCAR', role: 'Chief Engineer', startDate: '15/02/2026' }, { shipName: 'MOZUK MARINER', role: 'Chief Engineer', startDate: '10/01/2023', endDate: '20/11/2025' }] },
    { id: 'c304', name: 'Geordi La Forge', role: 'Electro-Technical Officer (ETO)', department: 'engine', email: 'g.laforge@mozukmarine.com', phoneNumber: '+1 312 555 0144', nationality: 'American', dateOfBirth: '16/02/1989', passportNumber: 'US-8391024', passportExpiry: '22/09/2030', seamanBookNo: 'SB-US-73819', seamanBookExpiry: '15/03/2028', signOnDate: '20/02/2026', signOnLocation: 'Rotterdam', assignedShipId: 'ship-3', assignedShipName: 'MSC OSCAR', vesselHistory: [{ shipName: 'MSC OSCAR', role: 'Electro-Technical Officer (ETO)', startDate: '20/02/2026' }] },
    { id: 'c305', name: 'Neelix Morales', role: 'Chief Cook', department: 'kitchen', email: 'n.morales@mozukmarine.com', phoneNumber: '+34 612 345 678', nationality: 'Spanish', dateOfBirth: '02/06/1984', passportNumber: 'ES-4829103', passportExpiry: '18/11/2030', seamanBookNo: 'SB-ES-39102', seamanBookExpiry: '10/08/2028', signOnDate: '05/03/2026', signOnLocation: 'Valencia', assignedShipId: 'ship-3', assignedShipName: 'MSC OSCAR', vesselHistory: [{ shipName: 'MSC OSCAR', role: 'Chief Cook', startDate: '05/03/2026' }] },

    { id: 'c401', name: 'Capt. Joao Silva', role: 'Master / Captain', department: 'master', email: 'j.silva@mozukmarine.com', phoneNumber: '+258 84 123 4567', nationality: 'Mozambican', dateOfBirth: '09/03/1973', passportNumber: 'MZ-9012834', passportExpiry: '15/04/2031', seamanBookNo: 'SB-MZ-00192', seamanBookExpiry: '20/10/2029', signOnDate: '10/01/2026', signOnLocation: 'Maputo', assignedShipId: 'ship-4', assignedShipName: 'MOZUK MARINER', vesselHistory: [{ shipName: 'MOZUK MARINER', role: 'Master / Captain', startDate: '10/01/2026' }, { shipName: 'SIRIOS BULK II', role: 'Chief Officer', startDate: '01/02/2022', endDate: '15/10/2025' }] },
    { id: 'c403', name: 'Antonio Cossa', role: 'Chief Officer', department: 'deck', email: 'a.cossa@mozukmarine.com', phoneNumber: '+258 82 987 6543', nationality: 'Mozambican', dateOfBirth: '25/11/1986', passportNumber: 'MZ-4819203', passportExpiry: '08/09/2030', seamanBookNo: 'SB-MZ-38291', seamanBookExpiry: '12/06/2028', signOnDate: '01/02/2026', signOnLocation: 'Beira', assignedShipId: 'ship-4', assignedShipName: 'MOZUK MARINER', vesselHistory: [{ shipName: 'MOZUK MARINER', role: 'Chief Officer', startDate: '01/02/2026' }] },
    { id: 'c402', name: 'Mateus Nhampossa', role: 'Chief Engineer', department: 'engine', email: 'm.nhampossa@mozukmarine.com', phoneNumber: '+258 84 555 1212', nationality: 'Mozambican', dateOfBirth: '14/06/1979', passportNumber: 'MZ-7283910', passportExpiry: '29/01/2031', seamanBookNo: 'SB-MZ-61920', seamanBookExpiry: '05/12/2028', signOnDate: '12/01/2026', signOnLocation: 'Maputo', assignedShipId: 'ship-4', assignedShipName: 'MOZUK MARINER', vesselHistory: [{ shipName: 'MOZUK MARINER', role: 'Chief Engineer', startDate: '12/01/2026' }] },
    { id: 'c404', name: 'Inacio Tembe', role: 'Chief Cook', department: 'kitchen', email: 'i.tembe@mozukmarine.com', phoneNumber: '+258 87 333 4444', nationality: 'Mozambican', dateOfBirth: '30/08/1988', passportNumber: 'MZ-3910284', passportExpiry: '11/07/2030', seamanBookNo: 'SB-MZ-29104', seamanBookExpiry: '18/04/2028', signOnDate: '25/01/2026', signOnLocation: 'Maputo', assignedShipId: 'ship-4', assignedShipName: 'MOZUK MARINER', vesselHistory: [{ shipName: 'MOZUK MARINER', role: 'Chief Cook', startDate: '25/01/2026' }] },
  ];

  const [companyCrew, setCompanyCrew] = useState<CrewMember[]>(() =>
    initialCrewData.map((c) => ({
      ...c,
      avatarUrl: c.avatarUrl || DEFAULT_CREW_AVATARS[c.id] || getCrewAvatarUrl(c),
    }))
  );

  // Initial Ships Specifications & Data
  const [rawShips, setRawShips] = useState<Array<Omit<Ship, 'crew'> & { crew?: CrewMember[] }>>([
    {
      id: 'ship-1',
      name: 'SIRIOS BULK II',
      imo: 'IMO 9143398',
      type: 'General Cargo Ship',
      builtYear: 1998,
      grossTonnage: 14500,
      flag: 'Marshall Islands',
      classification: 'DNV GL',
      addedAt: '21/09/2026',
      documents: [
        { id: 'd1', title: 'International Load Line Certificate', documentType: 'Statutory Certificate', documentNumber: 'ILLC-98-4412', issueDate: '10/04/2022', expiryDate: '09/04/2027', authority: 'DNV GL', status: 'valid', category: 'certifications' },
        { id: 'd2', title: 'Safety Management Certificate (SMC)', documentType: 'ISM Code Cert', documentNumber: 'SMC-2023-887', issueDate: '15/01/2023', expiryDate: '14/01/2028', authority: 'Lloyds Register', status: 'valid', category: 'certifications' },
        { id: 'd3', title: 'Marpol Air Pollution Prevention (IAPP)', documentType: 'Environmental Cert', documentNumber: 'IAPP-2021-09', issueDate: '01/10/2021', expiryDate: '01/10/2026', authority: 'Bureau Veritas', status: 'expiring', category: 'certifications' },
        { id: 'd4', title: 'Cargo Ship Safety Radio Certificate', documentType: 'Safety Cert', documentNumber: 'CSSR-2024-11', issueDate: '20/02/2024', expiryDate: '19/02/2029', authority: 'DNV GL', status: 'valid', category: 'certifications' },
        { id: 'd5', title: 'MAN B&W 6S50MC Engine Operation & Service Manual', documentType: 'Technical Manual', documentNumber: 'MAN-MANUAL-6S50', issueDate: '10/05/2020', expiryDate: '10/05/2030', authority: 'MAN Energy Solutions', status: 'valid', category: 'technical_documentation' },
        { id: 'd6', title: 'General Arrangement & Hold Capacity Plan', documentType: 'Ship Drawing', documentNumber: 'DWG-SB2-001', issueDate: '15/03/1998', expiryDate: '15/03/2035', authority: 'Shipyard Design Office', status: 'valid', category: 'technical_documentation' },
        { id: 'd7', title: 'Port of Rotterdam Entry Permit & Berth Clearance', documentType: 'Port Access Permit', documentNumber: 'RTM-PERMIT-2026', issueDate: '01/09/2026', expiryDate: '01/10/2026', authority: 'Port of Rotterdam Authority', status: 'valid', category: 'misc' },
        { id: 'd8', title: 'Bunker Delivery Note & Fuel Quality Invoice', documentType: 'Commercial Invoice', documentNumber: 'BDN-2026-0941', issueDate: '12/09/2026', expiryDate: '31/12/2026', authority: 'Shell Marine Fuels', status: 'valid', category: 'misc' },
      ],
      maintenance: [
        {
          id: 'm1',
          title: 'Main Engine Cylinder #3 Exhaust Valve Overhaul',
          category: 'Machinery',
          priority: 'urgent',
          loggedDate: '18/09/2026',
          dueDate: '25/09/2026',
          reportedBy: 'Chief Engineer Dimitrios Pappas',
          description: 'High exhaust temperature warning triggered during last sea voyage. Requires immediate valve seat grinding and spindle replacement.',
          status: 'open',
        },
        {
          id: 'm2',
          title: 'Auxiliary Generator #2 Fuel Injector Servicing',
          category: 'Electrical',
          priority: 'high',
          loggedDate: '19/09/2026',
          dueDate: '28/09/2026',
          reportedBy: 'Second Engineer Elena Rostova',
          description: 'Standard 2,000-hour running service for aux engine fuel injectors. Replacement gaskets and nozzles prepared.',
          status: 'in_progress',
        },
        {
          id: 'm3',
          title: 'Port Side Anchor Windlass Hydraulic Leak Fix',
          category: 'Machinery',
          priority: 'medium',
          loggedDate: '20/09/2026',
          dueDate: '05/10/2026',
          reportedBy: 'Chief Officer Alexey Ivanov',
          description: 'Minor hydraulic oil seepage observed near the winch drum motor seal during anchoring.',
          status: 'open',
        },
        {
          id: 'm4',
          title: 'Cargo Hold #2 Rubber Hatch Cover Seal Replacement',
          category: 'Hull',
          priority: 'low',
          loggedDate: '10/09/2026',
          dueDate: '20/09/2026',
          reportedBy: 'Chief Officer Alexey Ivanov',
          description: 'Replaced 12 meters of weathered neoprene packing strip to ensure weather-tightness prior to grain loading.',
          status: 'completed',
        },
      ],
      visitors: [
        {
          id: 'v1',
          date: '25/09/2026',
          fullName: 'Johnathan Miller',
          company: 'DNV Classification Society',
          reason: 'Annual Class & Safety Equipment Inspection',
          timeIn: '08:30',
          timeOut: '',
          location: 'Rotterdam Port, Berth 4',
        },
        {
          id: 'v2',
          date: '24/09/2026',
          fullName: 'Carlos Silva',
          company: 'Wärtsilä Marine Services',
          reason: 'Main Engine Fuel Injection System Diagnostics',
          timeIn: '09:15',
          timeOut: '16:45',
          location: 'Rotterdam Port, Berth 4',
        },
        {
          id: 'v3',
          date: '22/09/2026',
          fullName: 'Capt. Robert Chen',
          company: 'Port State Control (PSC)',
          reason: 'Routine Flag & Environmental Compliance Audit',
          timeIn: '10:00',
          timeOut: '14:30',
          location: 'Antwerp Anchorage',
        },
      ],
      ballastWaterLogs: [
        {
          id: 'bw1',
          entryNumber: 3,
          date: '24/09/2026',
          time: '08:30',
          imoCode: 'C',
          imoItem: 'C-1, C-2, C-3, C-4',
          operation: 'Deballasting',
          operationDescription: 'Discharge of ballast water to sea during bulk cargo loading at Rotterdam Berth 4.',
          tanks: 'Fore Peak Tank (FPT) & DBT 1P/1S',
          volumeM3: 450,
          gpsCoordinates: "51° 55' N, 003° 02' E (Rotterdam Port)",
          distanceFromLandNm: 0,
          depthMeters: 18,
          salinityPpt: 30.5,
          treatmentMethod: 'BWTS : Ballast Water Treatment System',
          officerInCharge: 'Chief Officer Alexey Ivanov',
          officerSignature: {
            signedBy: 'Alexey Ivanov',
            rank: 'Chief Officer',
            signedAt: '24/09/2026 09:15',
            signatureToken: 'EBWRB-SIG-7M89K2-ROT4',
            role: 'ballast_officer',
          },
          masterCountersignature: {
            signedBy: 'Capt. Marcus Vance',
            rank: 'Master / Captain',
            signedAt: '24/09/2026 18:30',
            signatureToken: 'EBWRB-MTR-99X402-ROT4',
            role: 'master',
          },
          status: 'countersigned_by_master',
          remarks: 'Deballasting during cargo loading at Rotterdam Berth 4. D-2 standard validated.',
        },
        {
          id: 'bw2',
          entryNumber: 2,
          date: '20/09/2026',
          time: '14:15',
          imoCode: 'A',
          imoItem: 'A-1, A-2, A-3, A-4',
          operation: 'Ballasting',
          operationDescription: 'Uptake of ballast water from sea via main sea chest for trim & sea passage stability.',
          tanks: 'Aft Peak Tank (APT) & DBT 2P/2S',
          volumeM3: 620,
          gpsCoordinates: "52° 10' N, 002° 45' E",
          distanceFromLandNm: 45,
          depthMeters: 42,
          salinityPpt: 34.8,
          treatmentMethod: 'BWTS : Ballast Water Treatment System',
          officerInCharge: 'Second Officer Kenji Sato',
          officerSignature: {
            signedBy: 'Kenji Sato',
            rank: 'Second Officer',
            signedAt: '20/09/2026 15:00',
            signatureToken: 'EBWRB-SIG-44P109-SEA2',
            role: 'ballast_officer',
          },
          masterCountersignature: {
            signedBy: 'Capt. Marcus Vance',
            rank: 'Master / Captain',
            signedAt: '20/09/2026 20:00',
            signatureToken: 'EBWRB-MTR-88A902-SEA2',
            role: 'master',
          },
          status: 'countersigned_by_master',
          remarks: 'Ballasting for vessel stability prior to North Sea passage.',
        },
        {
          id: 'bw3',
          entryNumber: 1,
          date: '15/09/2026',
          time: '22:00',
          imoCode: 'B',
          imoItem: 'B-1, B-2, B-3',
          operation: 'Internal Transfer',
          operationDescription: 'Internal redistribution from DBT 3P to DBT 3S for listing correction and hull stress mitigation.',
          tanks: 'DBT 3P & 3S',
          volumeM3: 350,
          gpsCoordinates: "48° 30' N, 006° 15' W (Atlantic Ocean)",
          distanceFromLandNm: 220,
          depthMeters: 2800,
          salinityPpt: 35.2,
          treatmentMethod: 'BWTS : Ballast Water Treatment System',
          officerInCharge: 'Chief Officer Alexey Ivanov',
          officerSignature: {
            signedBy: 'Alexey Ivanov',
            rank: 'Chief Officer',
            signedAt: '15/09/2026 23:10',
            signatureToken: 'EBWRB-SIG-33F501-ATL1',
            role: 'ballast_officer',
          },
          masterCountersignature: {
            signedBy: 'Capt. Marcus Vance',
            rank: 'Master / Captain',
            signedAt: '16/09/2026 08:00',
            signatureToken: 'EBWRB-MTR-12B980-ATL1',
            role: 'master',
          },
          status: 'countersigned_by_master',
          remarks: 'Internal ballast transfer performed in deep Atlantic waters (>2000m depth).',
        },
      ],
      sewageWaterLogs: [
        {
          id: 'sw1',
          date: '25/09/2026',
          time: '06:45',
          operation: 'Discharge to Sea (Outside Special Area)',
          type: 'Sewage (Black Water)',
          tankSource: 'Sewage Holding Tank #1',
          volumeM3: 12.5,
          gpsCoordinates: "53° 12' N, 004° 10' E",
          shipSpeedKnots: 14.2,
          officerInCharge: 'Second Engineer Elena Rostova',
          remarks: 'Discharged through IMO-approved STP at speed >4 knots (>12 NM from coast).',
        },
        {
          id: 'sw2',
          date: '22/09/2026',
          time: '11:30',
          operation: 'Discharge to Shore Facility',
          type: 'Grey Water',
          tankSource: 'Galley & Accommodation Grey Water Tank',
          volumeM3: 28.0,
          gpsCoordinates: "51° 55' N, 003° 02' E (Rotterdam Port)",
          shipSpeedKnots: 0,
          officerInCharge: 'Chief Engineer Dimitrios Pappas',
          remarks: 'Discharged to Port of Rotterdam shore reception facility barge.',
        },
      ],
      procurementOrders: [
        {
          id: 'po1',
          partName: 'Main Engine Fuel Injection Pump Valves',
          partNumber: 'MAN-B&W-50MC-08',
          provider: 'MAN Energy Solutions',
          orderDate: '20/09/2026',
          deliveryPort: 'Rotterdam Berth 4',
          quantity: 4,
          status: 'in_transit',
          officerInCharge: 'Chief Engineer Dimitrios Pappas',
          remarks: 'Urgent order for main engine overhaul at Rotterdam.',
        },
        {
          id: 'po2',
          partName: 'Turbocharger Bearing Unit & Seal Kit',
          partNumber: 'ABB-TCA66-8812',
          provider: 'ABB Turbocharging Services',
          orderDate: '15/09/2026',
          deliveryPort: 'Antwerp Port',
          quantity: 2,
          status: 'delivered',
          officerInCharge: 'Second Engineer Elena Rostova',
          remarks: 'Received and verified on board.',
        },
      ],
    },
    {
      id: 'ship-2',
      name: 'EVER GIVEN',
      imo: 'IMO 9811000',
      type: 'Container Ship',
      builtYear: 2018,
      grossTonnage: 219079,
      flag: 'Panama',
      classification: 'ClassNK',
      addedAt: '21/09/2026',
      documents: [
        { id: 'd201', title: 'Hull & Machinery Class Certificate', documentType: 'Class Certificate', documentNumber: 'NK-18-9921', issueDate: '01/05/2023', expiryDate: '30/04/2028', authority: 'ClassNK', status: 'valid', category: 'certifications' },
        { id: 'd202', title: 'ISM Code Document of Compliance', documentType: 'Safety Cert', documentNumber: 'DOC-2022-771', issueDate: '12/08/2022', expiryDate: '11/08/2027', authority: 'Panama Maritime', status: 'valid', category: 'certifications' },
        { id: 'd203', title: 'Container Lashing & Securing Manual', documentType: 'Technical Manual', documentNumber: 'EG-LASH-2018', issueDate: '01/09/2018', expiryDate: '01/09/2028', authority: 'Imabari Shipbuilding', status: 'valid', category: 'technical_documentation' },
        { id: 'd204', title: 'Suez Canal Transit Clearance & Toll Invoice', documentType: 'Port Clearance & Invoice', documentNumber: 'SCA-INV-2026-88', issueDate: '15/09/2026', expiryDate: '15/10/2026', authority: 'Suez Canal Authority', status: 'valid', category: 'misc' },
      ],
      maintenance: [
        {
          id: 'm201',
          title: 'Bow Thruster Hydraulic Oil Filtration & Inspection',
          category: 'Machinery',
          priority: 'high',
          loggedDate: '15/09/2026',
          dueDate: '01/10/2026',
          reportedBy: 'Chief Engineer Hiroshi Tanaka',
          description: 'Routine oil analysis showed minor particulate buildup. Perform oil flushing and filter element replacement.',
          status: 'open',
        },
        {
          id: 'm202',
          title: 'ECDIS Primary & Secondary Radar Calibration',
          category: 'Navigation',
          priority: 'low',
          loggedDate: '12/09/2026',
          dueDate: '18/09/2026',
          reportedBy: 'Capt. Alexander Wright',
          description: 'Annual navigation equipment sensor test and firmware sync verified by shore technician.',
          status: 'completed',
        },
      ],
      visitors: [
        {
          id: 'v201',
          date: '25/09/2026',
          fullName: 'Sven Lindemann',
          company: 'ClassNK Surveyor',
          reason: 'Hull Thickness & Structural Survey',
          timeIn: '09:00',
          timeOut: '',
          location: 'Port of Hamburg, Berth 9',
        },
      ],
      ballastWaterLogs: [
        {
          id: 'bw201',
          entryNumber: 2,
          date: '22/09/2026',
          time: '10:00',
          imoCode: 'C',
          imoItem: 'C-1, C-2, C-3, C-4',
          operation: 'Deballasting',
          operationDescription: 'Deballasting via BWTS treatment to maintain permissible air draft during container discharge.',
          tanks: 'Double Bottom Tanks #1 to #4',
          volumeM3: 1200,
          gpsCoordinates: "53° 33' N, 009° 59' E (Hamburg Port)",
          distanceFromLandNm: 0,
          depthMeters: 16,
          salinityPpt: 18.2,
          treatmentMethod: 'BWTS : Ballast Water Treatment System',
          officerInCharge: 'Chief Officer Carlos Mendez',
          officerSignature: {
            signedBy: 'Carlos Mendez',
            rank: 'Chief Officer',
            signedAt: '22/09/2026 11:30',
            signatureToken: 'EBWRB-SIG-901MND-HAM9',
            role: 'ballast_officer',
          },
          masterCountersignature: {
            signedBy: 'Capt. Marcus Vance',
            rank: 'Master / Captain',
            signedAt: '22/09/2026 19:00',
            signatureToken: 'EBWRB-MTR-772VNC-HAM9',
            role: 'master',
          },
          status: 'countersigned_by_master',
          remarks: 'Deballasting during mega-container discharge operation at Hamburg Berth 9.',
        },
        {
          id: 'bw202',
          entryNumber: 1,
          date: '18/09/2026',
          time: '16:00',
          imoCode: 'A',
          imoItem: 'A-1, A-2, A-3, A-4',
          operation: 'Ballasting',
          operationDescription: 'Ballast water uptake at sea for heavy weather transit ballast adjustment.',
          tanks: 'Aft Peak Tank (APT) & Wing Tanks 2P/2S',
          volumeM3: 850,
          gpsCoordinates: "54° 12' N, 006° 45' E",
          distanceFromLandNm: 60,
          depthMeters: 38,
          salinityPpt: 33.1,
          treatmentMethod: 'BWTS : Ballast Water Treatment System',
          officerInCharge: 'Chief Officer Carlos Mendez',
          officerSignature: {
            signedBy: 'Carlos Mendez',
            rank: 'Chief Officer',
            signedAt: '18/09/2026 17:15',
            signatureToken: 'EBWRB-SIG-551MND-NSEA',
            role: 'ballast_officer',
          },
          status: 'signed_by_officer',
          remarks: 'Awaiting Master final countersignature upon daily log closing.',
        },
      ],
      sewageWaterLogs: [
        {
          id: 'sw201',
          date: '20/09/2026',
          time: '15:30',
          operation: 'Discharge to Shore Facility',
          type: 'Sewage (Black Water)',
          tankSource: 'Main Sewage Holding Tank',
          volumeM3: 45.0,
          gpsCoordinates: "53° 33' N, 009° 59' E (Hamburg Port)",
          shipSpeedKnots: 0,
          officerInCharge: 'Second Engineer Lars Hansen',
          remarks: 'Shore hose connection to Hamburg port waste reception system.',
        },
      ],
    },
    {
      id: 'ship-3',
      name: 'MSC OSCAR',
      imo: 'IMO 9703291',
      type: 'Container Ship',
      builtYear: 2014,
      grossTonnage: 193000,
      flag: 'Panama',
      classification: 'Bureau Veritas',
      addedAt: '21/09/2026',
      documents: [
        { id: 'd301', title: 'International Sewage Pollution Prevention', documentType: 'Environmental Cert', documentNumber: 'ISPP-14-332', issueDate: '10/11/2020', expiryDate: '09/11/2025', authority: 'DNV GL', status: 'valid', category: 'certifications' },
        { id: 'd302', title: 'MAN B&W 11S90ME Main Engine Electrical Wiring Schematic', documentType: 'Electrical Schematic', documentNumber: 'DWG-ME-11S90', issueDate: '20/01/2015', expiryDate: '20/01/2030', authority: 'MAN Energy Solutions', status: 'valid', category: 'technical_documentation' },
        { id: 'd303', title: 'Charterer Voyage Instructions & Port Access Permit', documentType: 'Charterer Order', documentNumber: 'VOY-2026-992', issueDate: '10/09/2026', expiryDate: '10/10/2026', authority: 'MSC Line Chartering', status: 'valid', category: 'misc' },
      ],
      maintenance: [
        {
          id: 'm301',
          title: 'Turbocharger Nozzle Ring Inspection',
          category: 'Machinery',
          priority: 'urgent',
          loggedDate: '20/09/2026',
          dueDate: '24/09/2026',
          reportedBy: 'Chief Engineer Sven Lindqvist',
          description: 'Inspect carbon deposit buildup on main engine turbocharger intake blades.',
          status: 'in_progress',
        },
      ],
      visitors: [
        {
          id: 'v301',
          date: '24/09/2026',
          fullName: 'Pierre Laurent',
          company: 'Bureau Veritas',
          reason: 'ISM Code Internal Safety Audit',
          timeIn: '11:00',
          timeOut: '15:20',
          location: 'Port of Felixstowe',
        },
      ],
    },
    {
      id: 'ship-4',
      name: 'MOZUK MARINER',
      imo: 'IMO 9954321',
      type: 'Bulk Carrier',
      builtYear: 2021,
      grossTonnage: 45000,
      flag: 'Mozambique',
      classification: 'American Bureau of Shipping (ABS)',
      addedAt: '21/09/2026',
      documents: [
        { id: 'd401', title: 'National Certificate of Registry', documentType: 'Statutory Certificate', documentNumber: 'MZ-REG-2021-004', issueDate: '01/06/2021', expiryDate: '31/05/2031', authority: 'INAMAR Mozambique', status: 'valid', category: 'certifications' },
        { id: 'd402', title: 'Cargo Ship Safety Construction Certificate', documentType: 'Safety Cert', documentNumber: 'CSSC-MZ-2021-88', issueDate: '15/06/2021', expiryDate: '14/06/2026', authority: 'ABS Class', status: 'valid', category: 'certifications' },
        { id: 'd403', title: 'Cargo Hold Hatch Cover Hydraulic System Drawing', documentType: 'Technical Drawing', documentNumber: 'DWG-HC-MZ401', issueDate: '01/05/2021', expiryDate: '01/05/2031', authority: 'Mozambique Shipyard', status: 'valid', category: 'technical_documentation' },
        { id: 'd404', title: 'Maputo Port Berth Access Pass & Agency Invoice', documentType: 'Port Access & Invoice', documentNumber: 'MPT-INV-2026-04', issueDate: '18/09/2026', expiryDate: '18/10/2026', authority: 'Maputo Port Development Co', status: 'valid', category: 'misc' },
      ],
      maintenance: [
        {
          id: 'm401',
          title: 'Engine Room Bilge High Level Alarm Test',
          category: 'Safety',
          priority: 'low',
          loggedDate: '21/09/2026',
          dueDate: '30/09/2026',
          reportedBy: 'Chief Engineer Mateus Nhampossa',
          description: 'Routine float switch operation check for bilge wells #1 and #2.',
          status: 'open',
        },
      ],
      visitors: [
        {
          id: 'v401',
          date: '25/09/2026',
          fullName: 'Inacio Tembe Jr.',
          company: 'INAMAR Maritime Authority',
          reason: 'Port Safety & Bunkering License Inspection',
          timeIn: '08:00',
          timeOut: '12:00',
          location: 'Maputo Port, Berth 2',
        },
      ],
    },
  ]);

  const defaultOwnerDetails: ShipOwnerDetails = {
    companyName: 'MOZUK MARINE SHIPPING SERVICES S.A.',
    country: 'Mozambique',
    phoneNumber: '+258 21 300 450',
    subscriptionTier: 'Platinum',
    contactPeople: [
      {
        id: 'cp-1',
        fullName: 'Capt. Antonio Vance',
        position: 'Designated Person Ashore (DPA) & Fleet Operations Manager',
        country: 'Mozambique',
        phoneNumber: '+258 84 999 1122',
        email: 'a.vance@mozukmarine.com',
        description: 'Primary emergency contact for ISM/ISPS fleet operations & port clearance.',
      },
      {
        id: 'cp-2',
        fullName: 'Eng. Dimitris Pappas',
        position: 'Chief Technical Superintendent',
        country: 'Greece',
        phoneNumber: '+30 210 459 9800',
        email: 'tech.pappas@mozukmarine.com',
        description: 'Responsible for main engine overhauls, dry-docking & classification surveys.',
      },
      {
        id: 'cp-3',
        fullName: 'Sarah Jenkins',
        position: 'Crewing & HR Director',
        country: 'United Kingdom',
        phoneNumber: '+44 20 7946 0912',
        email: 'crewing@mozukmarine.com',
        description: 'Manages officer sign-ons, seaman contracts, and STCW certifications.',
      },
    ],
    employees: [
      {
        id: 'emp-1',
        name: 'Capt. Antonio Vance',
        position: 'Designated Person Ashore (DPA) & Fleet Operations Director',
        dateOfBirth: '14/08/1976',
        dateOfJoining: '01/03/2018',
        email: 'a.vance@mozukmarine.com',
        phoneNumber: '+258 84 999 1122',
        country: 'Mozambique',
        city: 'Maputo',
      },
      {
        id: 'emp-2',
        name: 'Eng. Dimitris Pappas',
        position: 'Chief Technical Superintendent',
        dateOfBirth: '22/11/1980',
        dateOfJoining: '15/06/2020',
        email: 'tech.pappas@mozukmarine.com',
        phoneNumber: '+30 210 459 9800',
        country: 'Greece',
        city: 'Piraeus',
      },
      {
        id: 'emp-3',
        name: 'Sarah Jenkins',
        position: 'Crewing & HR Director',
        dateOfBirth: '05/04/1985',
        dateOfJoining: '10/01/2021',
        email: 'crewing@mozukmarine.com',
        phoneNumber: '+44 20 7946 0912',
        country: 'United Kingdom',
        city: 'London',
      },
      {
        id: 'emp-4',
        name: 'Elena Rostova',
        position: 'Fleet Procurement & Logistics Manager',
        dateOfBirth: '19/09/1989',
        dateOfJoining: '01/09/2022',
        email: 'e.rostova@mozukmarine.com',
        phoneNumber: '+372 555 1234',
        country: 'Estonia',
        city: 'Tallinn',
      },
    ],
  };

  const [ownerDetails, setOwnerDetails] = useState<ShipOwnerDetails>(() => {
    const saved = localStorage.getItem('mozuk_owner_details');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Error parsing saved owner details:', e);
      }
    }
    return defaultOwnerDetails;
  });

  const [viewMode, setViewMode] = useState<'fleet' | 'profile' | '404'>('fleet');
  const [activeHomeTab, setActiveHomeTab] = useState<'dashboard' | 'fleet' | 'crew' | 'contacts'>('fleet');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [attemptedPath, setAttemptedPath] = useState<string>('');
  const [selectedShipId, setSelectedShipId] = useState<string | null>(null);
  const [activeShipTab, setActiveShipTab] = useState<'crew' | 'maintenance' | 'documents' | 'logbooks' | 'mrv_seemp' | 'ballast'>('documents');
  const [selectedCrewForProfile, setSelectedCrewForProfile] = useState<CrewMember | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isOwnerModalOpen, setIsOwnerModalOpen] = useState(false);

  const handleSaveOwnerDetails = (updated: ShipOwnerDetails) => {
    setOwnerDetails(updated);
    localStorage.setItem('mozuk_owner_details', JSON.stringify(updated));
  };

  // Sync theme changes to html element & localStorage
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('mozuk_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Synchronized Ships with Crew from companyCrew database & initial MRV/SEEMP + Spares seed data
  const ships: Ship[] = rawShips.map((ship) => {
    const seed = INITIAL_SHIP_EMISSIONS_DATA[ship.id];
    const sparesSeed = INITIAL_SHIP_SPARES_DATA[ship.id];
    return {
      ...ship,
      emissionProfile: ship.emissionProfile || seed?.emissionProfile,
      bunkerDeliveryNotes: ship.bunkerDeliveryNotes ?? seed?.bunkerDeliveryNotes ?? [],
      operationalReports: ship.operationalReports ?? seed?.operationalReports ?? [],
      machines: ship.machines ?? sparesSeed?.machines ?? [],
      spareParts: ship.spareParts ?? sparesSeed?.spareParts ?? [],
      crew: companyCrew.filter((c) => c.assignedShipId === ship.id),
    };
  });

  const selectedShip = ships.find((s) => s.id === selectedShipId) || null;

  // URL & IMO Navigation Routing logic
  const handleSelectShip = (
    ship: Ship | null,
    initialTab: 'crew' | 'maintenance' | 'documents' | 'logbooks' | 'mrv_seemp' | 'ballast' = 'documents'
  ) => {
    if (ship) {
      const imoSlug = ship.imo ? ship.imo.replace(/[^0-9]/g, '') || ship.imo.toLowerCase().trim().replace(/\s+/g, '-') : ship.id;
      const targetPath = `/${imoSlug}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ shipId: ship.id }, '', targetPath);
      }
      setSelectedShipId(ship.id);
      setActiveShipTab(initialTab);
      setViewMode('fleet');
    } else {
      if (window.location.pathname !== '/') {
        window.history.pushState({ shipId: null }, '', '/');
      }
      setSelectedShipId(null);
    }
  };

  const handleSelectCompanyProfile = () => {
    if (window.location.pathname !== '/company-profile') {
      window.history.pushState({ view: 'profile' }, '', '/company-profile');
    }
    setSelectedShipId(null);
    setViewMode('profile');
  };

  const handleSelectFleetDirectory = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState({ view: 'fleet' }, '', '/');
    }
    setSelectedShipId(null);
    setViewMode('fleet');
    setActiveHomeTab('fleet');
  };

  const handleSelectNavTab = (tab: 'dashboard' | 'fleet' | 'crew' | 'contacts') => {
    if (window.location.pathname !== '/') {
      window.history.pushState({ view: 'fleet' }, '', '/');
    }
    setSelectedShipId(null);
    setViewMode('fleet');
    setActiveHomeTab(tab);
  };

  useEffect(() => {
    const syncRouteFromUrl = () => {
      const pathname = decodeURIComponent(window.location.pathname).trim().replace(/^\/+|\/+$/g, '');
      if (!pathname) {
        setSelectedShipId(null);
        setViewMode('fleet');
        return;
      }
      if (pathname === 'company-profile') {
        setSelectedShipId(null);
        setViewMode('profile');
        return;
      }
      if (pathname === 'contacts' || pathname === 'company-contacts') {
        setSelectedShipId(null);
        setViewMode('fleet');
        setActiveHomeTab('contacts');
        return;
      }

      const pathDigits = pathname.replace(/[^0-9]/g, '');
      const matchingShip = rawShips.find((ship) => {
        const shipDigits = ship.imo ? ship.imo.replace(/[^0-9]/g, '') : '';
        if (pathDigits && shipDigits && pathDigits === shipDigits) {
          return true;
        }
        return (
          pathname.toLowerCase() === (ship.imo || '').toLowerCase() ||
          pathname.toLowerCase() === ship.id.toLowerCase()
        );
      });

      if (matchingShip) {
        setSelectedShipId(matchingShip.id);
        setViewMode('fleet');
      } else {
        setSelectedShipId(null);
        setAttemptedPath(window.location.pathname);
        setViewMode('404');
      }
    };

    syncRouteFromUrl();
    window.addEventListener('popstate', syncRouteFromUrl);
    return () => window.removeEventListener('popstate', syncRouteFromUrl);
  }, [rawShips]);

  // Handlers for Ships
  const handleAddShip = (newShip: Ship) => {
    setRawShips((prev) => [newShip, ...prev]);
    handleSelectShip(newShip);
  };

  const handleRemoveShip = (shipId: string) => {
    setRawShips((prev) => prev.filter((s) => s.id !== shipId));
    // Unassign crew on this ship
    setCompanyCrew((prev) =>
      prev.map((c) => (c.assignedShipId === shipId ? { ...c, assignedShipId: undefined, assignedShipName: undefined } : c))
    );
    if (selectedShipId === shipId) {
      setSelectedShipId(null);
    }
  };

  const handleUpdateShip = (updatedShip: Ship) => {
    setRawShips((prev) =>
      prev.map((s) => (s.id === updatedShip.id ? updatedShip : s))
    );
    // Sync crew changes if updatedShip.crew modified
    if (updatedShip.crew) {
      setCompanyCrew((prev) => {
        const otherCrew = prev.filter((c) => c.assignedShipId !== updatedShip.id);
        const shipCrew = updatedShip.crew.map((c) => ({
          ...c,
          assignedShipId: updatedShip.id,
          assignedShipName: updatedShip.name,
        }));
        return [...shipCrew, ...otherCrew];
      });
    }
  };

  // Handlers for Company Master Crew Roster
  const handleAddCompanyCrew = (newCrew: CrewMember) => {
    const crewWithAvatar = {
      ...newCrew,
      avatarUrl: newCrew.avatarUrl || getCrewAvatarUrl(newCrew),
    };
    setCompanyCrew((prev) => [crewWithAvatar, ...prev]);
  };

  const handleUpdateCompanyCrew = (updatedCrew: CrewMember) => {
    setCompanyCrew((prev) =>
      prev.map((c) => (c.id === updatedCrew.id ? updatedCrew : c))
    );
  };

  const handleRemoveCompanyCrew = (crewId: string) => {
    setCompanyCrew((prev) => prev.filter((c) => c.id !== crewId));
  };

  const handleAssignExistingCrewToShip = (
    crewId: string,
    role?: string,
    signOnDate?: string,
    signOnLocation?: string
  ) => {
    if (!selectedShip) return;

    setCompanyCrew((prev) =>
      prev.map((c) => {
        if (c.id === crewId) {
          const newRole = role || c.role;
          const newSignOn = signOnDate ? formatDate(signOnDate) : c.signOnDate;
          const newLocation = signOnLocation || c.signOnLocation;

          const history = c.vesselHistory || [];
          const activeIdx = history.findIndex((h) => !h.endDate && h.shipName === selectedShip.name);

          let updatedHistory = [...history];
          if (activeIdx === -1) {
            updatedHistory = updatedHistory.map((h) => (!h.endDate ? { ...h, endDate: newSignOn } : h));
            updatedHistory.unshift({
              shipName: selectedShip.name,
              role: newRole,
              startDate: newSignOn,
            });
          }

          return {
            ...c,
            role: newRole,
            signOnDate: newSignOn,
            signOnLocation: newLocation,
            assignedShipId: selectedShip.id,
            assignedShipName: selectedShip.name,
            vesselHistory: updatedHistory,
          };
        }
        return c;
      })
    );
  };

  const handleUnassignCrewFromShip = (crewId: string) => {
    setCompanyCrew((prev) =>
      prev.map((c) => {
        if (c.id === crewId) {
          const history = (c.vesselHistory || []).map((h) =>
            !h.endDate ? { ...h, endDate: getTodayDDMMYYYY() } : h
          );
          return {
            ...c,
            assignedShipId: undefined,
            assignedShipName: undefined,
            vesselHistory: history,
          };
        }
        return c;
      })
    );
  };

  // Fleet Overview Metrics
  const totalFleetCount = ships.length;
  const totalCrewCount = companyCrew.length;
  const totalOnboardCrewCount = companyCrew.filter((c) => c.assignedShipId).length;
  const totalDocsCount = ships.reduce((acc, s) => acc + s.documents.length, 0);
  const totalOpenRepairsCount = ships.reduce(
    (acc, s) => acc + s.maintenance.filter((m) => m.status !== 'completed').length,
    0
  );

  return (
    <div className="min-h-screen flex flex-col selection:bg-[#28ada4]/35 selection:text-white transition-colors duration-300">
      {/* Background Cyber Gradient Overlay */}
      <div className="bg-mozuk-overlay" />

      {/* Fixed Top Header (60px height, locked to top of viewport) */}
      <header className="header-nav fixed top-0 left-0 right-0 h-[60px] z-30 px-4 lg:px-6 flex items-center border-b border-[var(--color-glass-border)] backdrop-blur-md bg-[var(--color-surface)] shadow-lg">
        <div className="w-full flex items-center justify-between gap-4">
          {/* Taneet Branding */}
          <div className="flex items-center shrink-0">
            <div
              onClick={handleSelectFleetDirectory}
              className="flex items-center cursor-pointer group py-0.5"
              title="Fleet Directory"
            >
              <img
                src="/taneet-logo.png"
                alt="Taneet Logo"
                className="h-7 sm:h-8 md:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_0_10px_rgba(40,173,164,0.18)]"
              />
            </div>
          </div>

          {/* Nav Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Theme Toggle Button (Light/Dark Mode) */}
            <motion.button
              whileHover={{ scale: 1.08, rotate: 12 }}
              whileTap={{ scale: 0.92 }}
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-full btn-mozuk-secondary text-[var(--text-main)] transition-colors shrink-0"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#28ada4]" />
              ) : (
                <Moon className="w-4 h-4 text-[#7b0b76]" />
              )}
            </motion.button>

            {(selectedShip || viewMode === '404') && (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleSelectFleetDirectory}
                className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-full btn-mozuk-secondary font-bold text-[11px] sm:text-xs shrink-0"
              >
                ← Back to Fleet Directory
              </motion.button>
            )}

            {/* Logout Button */}
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleSelectFleetDirectory}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#7b0b76] hover:bg-[#650861] text-white border border-[#7b0b76] font-bold text-[11px] sm:text-xs flex items-center gap-1.5 transition shadow-sm shrink-0"
              title="Log out of Fleet Portal"
            >
              <LogOut className="w-3.5 h-3.5 text-white" />
              <span>Logout</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Clipped Left-Side Navigation Bar (Fixed to left viewport edge from top-[60px] to bottom-0, never scrolls) */}
      <aside
        className={`fixed top-[60px] left-0 bottom-0 z-20 ${
          isSidebarCollapsed ? 'w-14' : 'w-60 xl:w-64'
        } bg-white text-black border-r border-gray-200 flex flex-col justify-between p-0 select-none transition-[width] duration-200 ease-in-out overflow-hidden shadow-sm`}
      >
        <div>
          <div
            className={`h-11 flex items-center ${
              isSidebarCollapsed ? 'justify-center px-0' : 'justify-between px-4'
            } border-b border-gray-200 bg-white`}
          >
            {!isSidebarCollapsed && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-black truncate">
                Navigation Menu
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              title={isSidebarCollapsed ? 'Expand Navigation Menu' : 'Collapse Navigation Menu'}
              className="p-1.5 text-black hover:text-[#28ada4] transition-colors cursor-pointer shrink-0"
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSelectNavTab('dashboard')}
            title="DASHBOARD"
            className={`w-full h-11 flex items-center ${
              isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-4'
            } rounded-none font-['Montserrat',sans-serif] font-bold text-[11px] uppercase tracking-wider text-left transition-colors cursor-pointer ${
              !selectedShip && viewMode === 'fleet' && activeHomeTab === 'dashboard'
                ? 'bg-[#28ada4] text-white'
                : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">DASHBOARD</span>}
          </button>

          {/* REGISTERED FLEET Parent Nav Section with Selected Ship Sub-Category */}
          <div className="w-full">
            <button
              type="button"
              onClick={() => handleSelectNavTab('fleet')}
              title="REGISTERED FLEET"
              className={`w-full h-11 flex items-center ${
                isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-4'
              } rounded-none font-['Montserrat',sans-serif] font-bold text-[11px] uppercase tracking-wider text-left transition-colors cursor-pointer ${
                !selectedShip && viewMode === 'fleet' && activeHomeTab === 'fleet'
                  ? 'bg-[#28ada4] text-white'
                  : 'bg-white text-black hover:bg-gray-100'
              }`}
            >
              <Anchor className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span className="truncate">REGISTERED FLEET</span>}
            </button>

            {/* Sub-category for Selected Ship & its Subsections with Continuous Left Teal Line & Animations */}
            <AnimatePresence initial={false}>
              {selectedShip && (
                <motion.div
                  key={`ship-nav-section-${selectedShip.id}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full overflow-hidden"
                >
                  <motion.div
                    initial={{ y: -8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -8, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                  >
                    {/* Ship Menu Header Item - White on Teal when active with Left Teal Line */}
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectShip(selectedShip, 'documents');
                      }}
                      title={selectedShip.name}
                      className={`w-full h-10 flex items-center ${
                        isSidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 pl-6 pr-4'
                      } rounded-none font-['Montserrat',sans-serif] font-bold text-[11px] uppercase tracking-wider text-left transition-colors cursor-pointer bg-[#28ada4] text-white border-l-4 border-[#28ada4]`}
                    >
                      <ShipIcon className="w-4 h-4 text-white shrink-0" />
                      {!isSidebarCollapsed && (
                        <span className="truncate font-extrabold text-white">{selectedShip.name}</span>
                      )}
                    </button>

                    {/* Subsections under the Ship Menu with Continuous Left Teal Line & Sliding Highlight */}
                    <div className="w-full flex flex-col bg-white">
                      {[
                        { id: 'documents' as const, label: 'Vessel Documents', icon: FileCheck },
                        { id: 'crew' as const, label: 'Crew', icon: Users },
                        { id: 'logbooks' as const, label: 'Digital Logbooks', icon: BookOpen },
                        { id: 'maintenance' as const, label: 'Maintenance & Spares', icon: Wrench },
                        { id: 'mrv_seemp' as const, label: 'MRV & SEEMP Part II', icon: Gauge },
                      ].map((sub) => {
                        const isActive = activeShipTab === sub.id;
                        const IconComp = sub.icon;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setActiveShipTab(sub.id);
                              setViewMode('fleet');
                            }}
                            title={`${selectedShip.name} - ${sub.label}`}
                            className={`relative w-full h-9 flex items-center ${
                              isSidebarCollapsed ? 'justify-center px-0' : 'gap-2 pl-9 pr-4'
                            } rounded-none font-['Montserrat',sans-serif] font-bold text-[10.5px] uppercase tracking-wider text-left transition-colors cursor-pointer border-l-4 border-[#28ada4] ${
                              isActive
                                ? 'text-[#1a827a]'
                                : 'bg-white text-black hover:bg-gray-100'
                            }`}
                          >
                            {/* Sliding Light Teal Highlight Pill */}
                            {isActive && (
                              <motion.div
                                layoutId="activeShipSubHighlight"
                                transition={{
                                  type: 'spring',
                                  stiffness: 450,
                                  damping: 32,
                                }}
                                className="absolute inset-0 bg-[#28ada4]/15 z-0"
                              />
                            )}

                            <IconComp
                              className={`w-3.5 h-3.5 shrink-0 relative z-10 transition-colors duration-200 ${
                                isActive ? 'text-[#28ada4]' : 'text-black'
                              }`}
                            />
                            {!isSidebarCollapsed && (
                              <span
                                className={`truncate relative z-10 transition-colors duration-200 ${
                                  isActive ? 'text-[#1a827a] font-extrabold' : 'text-black'
                                }`}
                              >
                                {sub.label}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => handleSelectNavTab('crew')}
            title="COMPANY CREW"
            className={`w-full h-11 flex items-center ${
              isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-4'
            } rounded-none font-['Montserrat',sans-serif] font-bold text-[11px] uppercase tracking-wider text-left transition-colors cursor-pointer ${
              !selectedShip && viewMode === 'fleet' && activeHomeTab === 'crew'
                ? 'bg-[#28ada4] text-white'
                : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">COMPANY CREW</span>}
          </button>

          <button
            type="button"
            onClick={() => handleSelectNavTab('contacts')}
            title="COMPANY CONTACTS"
            className={`w-full h-11 flex items-center ${
              isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-4'
            } rounded-none font-['Montserrat',sans-serif] font-bold text-[11px] uppercase tracking-wider text-left transition-colors cursor-pointer ${
              !selectedShip && viewMode === 'fleet' && activeHomeTab === 'contacts'
                ? 'bg-[#28ada4] text-white'
                : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            <Contact className="w-4 h-4 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">COMPANY CONTACTS</span>}
          </button>
        </div>

        {/* Bottom of Vertical Navigation Bar: Company Profile (exact h-11 box-border with border-t) */}
        <div className="mt-auto h-11 shrink-0 border-t border-gray-200 bg-white flex items-stretch">
          <button
            type="button"
            onClick={handleSelectCompanyProfile}
            title="COMPANY PROFILE"
            className={`w-full h-full flex items-center ${
              isSidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-4'
            } rounded-none font-['Montserrat',sans-serif] font-bold text-[11px] uppercase tracking-wider text-left transition-colors cursor-pointer ${
              !selectedShip && viewMode === 'profile'
                ? 'bg-[#28ada4] text-white'
                : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            <Building2 className={`w-4 h-4 shrink-0 ${!selectedShip && viewMode === 'profile' ? 'text-white' : 'text-black'}`} />
            {!isSidebarCollapsed && <span className="truncate">COMPANY PROFILE</span>}
          </button>
        </div>
      </aside>

      {/* Right-Hand Content Area (Fluidly scaled across all laptop & monitor sizes) */}
      <div
        className={`flex-1 flex flex-col min-h-screen pt-[60px] pb-11 ${
          isSidebarCollapsed ? 'pl-14' : 'pl-60 xl:pl-64'
        } transition-[padding] duration-200 ease-in-out`}
      >
        <main className="flex-1 min-w-0 w-full px-5 xl:px-8 2xl:px-10 py-6">
          <div className="w-full max-w-[1920px] mx-auto">
            {selectedShip ? (
              <motion.div
                key="vessel-profile"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              >
                <VesselProfilePage
                  ship={selectedShip}
                  companyCrew={companyCrew}
                  onBack={handleSelectFleetDirectory}
                  onUpdateShip={handleUpdateShip}
                  onAssignExistingCrewToShip={handleAssignExistingCrewToShip}
                  onUnassignCrewFromShip={handleUnassignCrewFromShip}
                  activeTab={activeShipTab}
                  onTabChange={(tab) => setActiveShipTab(tab)}
                />
              </motion.div>
            ) : viewMode === '404' ? (
              <motion.div
                key="404-page"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              >
                <NotFoundPage attemptedPath={attemptedPath} />
              </motion.div>
            ) : viewMode === 'profile' ? (
              <CompanyProfilePage
                ownerDetails={ownerDetails}
                ships={ships}
                companyCrew={companyCrew}
                onBack={handleSelectFleetDirectory}
                onOpenEditModal={() => setIsOwnerModalOpen(true)}
                onSelectShip={(ship) => handleSelectShip(ship)}
                onUpdateOwnerDetails={handleSaveOwnerDetails}
              />
            ) : activeHomeTab === 'dashboard' ? (
              <DashboardView
                ships={ships}
                companyCrew={companyCrew}
                theme={theme}
                onSelectShip={(ship) => handleSelectShip(ship)}
              />
            ) : activeHomeTab === 'fleet' ? (
              <ShipList
                ships={ships}
                onSelectShip={(ship) => handleSelectShip(ship)}
                onRemoveShip={handleRemoveShip}
                onRegisterVessel={() => setIsAddModalOpen(true)}
              />
            ) : activeHomeTab === 'crew' ? (
              <CompanyCrewList
                companyCrew={companyCrew}
                ships={ships}
                onSelectShip={(ship) => handleSelectShip(ship)}
                onSelectCrewMember={(crew) => setSelectedCrewForProfile(crew)}
                onAddCrewMember={handleAddCompanyCrew}
                onUpdateCrewMember={handleUpdateCompanyCrew}
                onRemoveCrewMember={handleRemoveCompanyCrew}
              />
            ) : (
              <CompanyContactsPage
                ownerDetails={ownerDetails}
                onUpdateOwnerDetails={handleSaveOwnerDetails}
              />
            )}
          </div>
        </main>

        {/* Fixed Bottom Footer (h-11 box-border with border-t, continuously aligned with Company Profile tab) */}
        <footer
          className={`fixed bottom-0 right-0 z-20 h-11 ${
            isSidebarCollapsed ? 'left-14' : 'left-60 xl:left-64'
          } flex items-center border-t border-[var(--color-glass-border)] backdrop-blur-md bg-[var(--color-surface)] px-5 xl:px-8 2xl:px-10 text-[11px] text-[var(--text-muted)] transition-[left] duration-200 ease-in-out`}
        >
          <div className="w-full max-w-[1920px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 truncate">
              <img
                src="/taneet-logo.png"
                alt="Taneet Logo"
                className="h-4 w-auto opacity-80 shrink-0"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
              <div className="truncate">
                © 2026 <strong className="text-[var(--text-main)]">Taneet</strong> - by <strong className="text-[var(--text-main)]">Mozuk Marine</strong>. All rights reserved.
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Add Ship Modal */}
      <AddShipModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddShip={handleAddShip}
      />

      {/* Ship Owner Details Modal */}
      <ShipOwnerModal
        isOpen={isOwnerModalOpen}
        onClose={() => setIsOwnerModalOpen(false)}
        ownerDetails={ownerDetails}
        onSave={handleSaveOwnerDetails}
      />
    </div>
  );
}
