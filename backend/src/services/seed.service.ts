import { AiVectorModel } from '../models/AiVector.model';
import { CategoryModel } from '../models/Category.model';
import { sha256 } from '../utils/crypto';

export const SYSTEM_CATEGORIES: Array<{
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
}> = [
  { name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#F16F7A' },
  { name: 'Groceries', type: 'expense', icon: 'shopping-basket', color: '#20C7B0' },
  { name: 'Transport & Fuel', type: 'expense', icon: 'car', color: '#8065FF' },
  { name: 'Housing & Rent', type: 'expense', icon: 'home', color: '#E8B45B' },
  { name: 'Utilities & Bills', type: 'expense', icon: 'zap', color: '#A895FF' },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#EC4899' },
  { name: 'Health & Medical', type: 'expense', icon: 'heart-pulse', color: '#36B37E' },
  { name: 'Entertainment & Subscriptions', type: 'expense', icon: 'tv', color: '#6366F1' },
  { name: 'Education & Upskilling', type: 'expense', icon: 'book-open', color: '#14B8A6' },
  { name: 'Travel', type: 'expense', icon: 'plane', color: '#38BDF8' },
  { name: 'EMI & Debt Repayment', type: 'expense', icon: 'credit-card', color: '#F97316' },
  { name: 'Other Expense', type: 'expense', icon: 'tag', color: '#94A3B8' },
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#36B37E' },
  { name: 'Freelance & Consulting', type: 'income', icon: 'laptop', color: '#20C7B0' },
  { name: 'Investments & Dividends', type: 'income', icon: 'trending-up', color: '#8065FF' },
  { name: 'Refunds & Cashback', type: 'income', icon: 'rotate-ccw', color: '#A895FF' },
  { name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#38BDF8' }
];

const EDUCATION_PLAYBOOKS = [
  {
    sourceId: 'playbook_50_30_20_india',
    title: '50/30/20 Cash-Flow Reset for Monthly Overspending',
    tags: ['overspending', 'budget', 'savings', 'cash-flow', 'salary'],
    text: 'When expenses exceed 85% of monthly income, split take-home pay into 50% essentials (rent, groceries, utilities, EMIs), 30% flexible wants (dining, shopping, entertainment), and 20% automated savings/debt reduction. Move the 20% into a dedicated Savings wallet on payday before discretionary spending begins.'
  },
  {
    sourceId: 'playbook_budget_breach_recovery',
    title: 'Recovering When a Category Budget Crosses 75% Mid-Month',
    tags: ['budget_warning', 'budget_exceeded', 'food', 'shopping', 'dining'],
    text: 'If a discretionary budget like Food & Dining or Shopping passes 75% before day 20 of the month, switch to a daily remaining cap: divide remaining budget by days left in the month, freeze non-essential UPI/card orders for 5 days, and review small frequent micro-transactions under ₹500 that silently drain cash flow.'
  },
  {
    sourceId: 'playbook_subscription_creep',
    title: 'Eliminating Subscription Creep & Recurring Leakage',
    tags: ['subscriptions', 'recurring', 'bills', 'leakage'],
    text: 'Audit all active monthly and annual subscriptions quarterly. Cancel any service unused in the last 30 days, downgrade overlapping OTT or cloud plans, and set bill reminders 3 days ahead of auto-debit dates to prevent surprise wallet dips or penalty fees.'
  },
  {
    sourceId: 'playbook_emergency_fund_buffer',
    title: 'Building a 3-to-6 Month Emergency Buffer in INR',
    tags: ['emergency', 'savings_goal', 'stability', 'buffer'],
    text: 'Calculate essential monthly expenses (housing, groceries, utilities, EMIs). Target 3 months of essentials first in a liquid Savings wallet. Even transferring ₹1,000–₹2,500 weekly via an internal wallet transfer builds resilience without distorting monthly expense analytics.'
  },
  {
    sourceId: 'playbook_debt_avalanche',
    title: 'High-Interest Debt & EMI Relief Strategy',
    tags: ['emi', 'debt', 'credit_card', 'interest', 'shortfall'],
    text: 'Prioritize paying off highest-interest debt (such as credit card revolving balances) first while paying minimums on lower-rate obligations. Never mix credit card float with actual cash balance; track card spend as expenses immediately so you see real remaining disposable cash.'
  },
  {
    sourceId: 'playbook_irregular_income',
    title: 'Smoothing Irregular or Freelance Cash Flow',
    tags: ['freelance', 'irregular', 'income', 'tax'],
    text: 'If income fluctuates month to month, set monthly budgets against your trailing 3-month conservative baseline rather than peak months. Park surplus from high-income months in a separate buffer wallet and set aside 20-30% for taxes and quarterly obligations.'
  }
];

export async function ensureSystemSeedData(): Promise<void> {
  const existingCount = await CategoryModel.countDocuments({ scope: 'system' });
  if (existingCount === 0) {
    await CategoryModel.insertMany(
      SYSTEM_CATEGORIES.map((c) => ({
        userId: null,
        scope: 'system',
        name: c.name,
        type: c.type,
        icon: c.icon,
        color: c.color,
        isArchived: false
      }))
    );
  }

  for (const pb of EDUCATION_PLAYBOOKS) {
    const contentHash = sha256(pb.text);
    await AiVectorModel.updateOne(
      { scope: 'system_playbook', sourceId: pb.sourceId },
      {
        $setOnInsert: {
          userId: null,
          scope: 'system_playbook',
          sourceType: 'education_playbook',
          sourceId: pb.sourceId,
          title: pb.title,
          text: pb.text,
          tags: pb.tags,
          modelVersion: 'curated-v1',
          contentHash,
          sensitivity: 'public_guidance',
          embedding: []
        }
      },
      { upsert: true }
    );
  }
}
