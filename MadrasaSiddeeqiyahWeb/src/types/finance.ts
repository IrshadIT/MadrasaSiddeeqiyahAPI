export interface ExpenseItem {
  id: number;
  title: string;
  category: string;
  amount: number;
  date: string;
  spentBy: string;
  receiptNumber: string;
  description: string;
  campusName: string;
}

export interface DonationItem {
  id: number;
  donorName: string;
  amount: number;
  date: string;
  purpose: string;
  receiptNumber: string;
  campusName: string;
}

export interface CategorySpending {
  category: string;
  amount: number;
  percentage: number;
}

export interface FinancePage<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

export interface FinanceSummary {
  lifetimeDonationsReceived: number;
  lifetimeExpensesRecorded: number;
  recordedNetDifference: number;
  categoryBreakdown: CategorySpending[];
  totalCampuses: number;
  totalStudentsEnrolled: number;
  totalCapacity: number;
}

export interface CampusItem {
  id: number;
  name: string;
  branchCode: string;
  city: string;
  state: string;
  studentCapacity: number;
  currentStudents: number;
  capacityUtilizationPercentage: number;
}
