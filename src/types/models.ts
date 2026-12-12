export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  engineSize: string;
  licensePlate: string;
  currentOdometer: number;
  /** File name inside the app's document directory, or null. */
  imageFile: string | null;
  createdAt: string;
}

export interface VehicleWithTotals extends Vehicle {
  totalCost: number;
}

export type ExpenseCategory = 'fuel' | 'oil_change' | 'tires' | 'repairs' | 'insurance' | 'registration' | 'parking' | 'other';

export interface CarExpense {
  id: string;
  vehicleId: string;
  category: Exclude<ExpenseCategory, 'fuel'>;
  amount: number;
  date: string;
  odometer: number | null;
  notes: string;
  createdAt: string;
}

export interface FuelLog {
  id: string;
  vehicleId: string;
  date: string;
  odometer: number;
  milliliters: number;
  totalCost: number;
  isFullTank: boolean;
  notes: string;
  createdAt: string;
}

export interface Maintenance {
  id: string;
  vehicleId: string;
  title: string;
  lastServiceDate: string | null;
  lastServiceOdometer: number | null;
  intervalKm: number | null;
  intervalMonths: number | null;
  reminderEnabled: boolean;
  notificationIds: string[];
  notes: string;
}

export interface ServiceRecord {
  id: string;
  maintenanceId: string | null;
  vehicleId: string;
  title: string;
  date: string;
  odometer: number | null;
  cost: number;
  notes: string;
}
