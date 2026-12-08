import api from './api';
import type { FinanceSummary, FinancePage, ExpenseItem, DonationItem, CampusItem } from '../types/finance';

export const financeService = {
  getSummary: async (): Promise<FinanceSummary> => {
    const response = await api.get<FinanceSummary>('/finance/summary');
    return response.data;
  },
  getExpenses: async (category?: string, campus?: string, pageNumber = 1, pageSize = 20): Promise<FinancePage<ExpenseItem>> => {
    const response = await api.get<FinancePage<ExpenseItem>>('/finance/expenses', {
      params: { category, campus, pageNumber, pageSize }
    });
    return response.data;
  },
  getDonations: async (pageNumber = 1, pageSize = 20): Promise<FinancePage<DonationItem>> => {
    const response = await api.get<FinancePage<DonationItem>>('/finance/donations', { params: { pageNumber, pageSize } });
    return response.data;
  },
  getCampuses: async (): Promise<CampusItem[]> => {
    const response = await api.get<CampusItem[]>('/campus');
    return response.data;
  },
  getCampusById: async (id: number): Promise<CampusItem> => {
    const response = await api.get<CampusItem>(`/campus/${id}`);
    return response.data;
  },
  createExpense: async (data: Partial<ExpenseItem>): Promise<ExpenseItem> => {
    const response = await api.post<ExpenseItem>('/finance/expenses', data);
    return response.data;
  },
  createDonation: async (data: Partial<DonationItem>): Promise<DonationItem> => {
    const response = await api.post<DonationItem>('/finance/donations', data);
    return response.data;
  }
};
