import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { BillModel } from '../models/Bill.model';
import { BudgetModel } from '../models/Budget.model';
import { CategoryModel } from '../models/Category.model';
import { SavingsGoalModel } from '../models/SavingsGoal.model';
import { SubscriptionModel } from '../models/Subscription.model';
import { TransactionModel } from '../models/Transaction.model';
import { UserModel } from '../models/User.model';
import { WalletModel } from '../models/Wallet.model';
import { evaluateBudgetsForUser } from '../modules/budgets/budgets.service';
import { evaluateUpcomingRemindersForUser } from '../modules/notifications/notifications.service';
import { ensureSystemSeedData } from '../services/seed.service';

async function runSeed() {
  await connectDatabase();
  await ensureSystemSeedData();

  const demoEmail = 'demo@finora.app';
  let user = await UserModel.findOne({ email: demoEmail });
  if (!user) {
    const passwordHash = await bcrypt.hash('FinoraDemo123', 10);
    user = await UserModel.create({
      name: 'Aarav Sharma',
      email: demoEmail,
      passwordHash,
      status: 'active',
      role: 'user',
      emailVerifiedAt: new Date()
    });
  }

  const existingWallets = await WalletModel.countDocuments({ userId: user._id });
  if (existingWallets === 0) {
    const [bankWallet, upiWallet, cashWallet, savingsWallet] = await WalletModel.create([
      {
        userId: user._id,
        name: 'HDFC Primary Bank',
        type: 'bank',
        currency: 'INR',
        openingBalancePaise: 12000000, // ₹1,20,000
        currentBalancePaise: 12000000,
        institutionLabel: 'HDFC Savings'
      },
      {
        userId: user._id,
        name: 'UPI Everyday',
        type: 'upi',
        currency: 'INR',
        openingBalancePaise: 1850000, // ₹18,500
        currentBalancePaise: 1850000
      },
      {
        userId: user._id,
        name: 'Cash Wallet',
        type: 'cash',
        currency: 'INR',
        openingBalancePaise: 450000, // ₹4,500
        currentBalancePaise: 450000
      },
      {
        userId: user._id,
        name: 'Emergency Reserve',
        type: 'savings',
        currency: 'INR',
        openingBalancePaise: 25000000, // ₹2,50,000
        currentBalancePaise: 25000000
      }
    ]);

    const categories = await CategoryModel.find({ scope: 'system' }).lean();
    const catByName = new Map(categories.map((c) => [c.name, c._id]));

    const now = new Date();
    const dayAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

    const sampleTxs = [
      {
        walletId: bankWallet._id,
        type: 'income' as const,
        amountPaise: 9500000, // ₹95,000
        categoryId: catByName.get('Salary'),
        merchant: 'TechCorp India Pvt Ltd',
        description: 'Monthly Salary Credit',
        occurredAt: dayAgo(4)
      },
      {
        walletId: bankWallet._id,
        type: 'expense' as const,
        amountPaise: 2400000, // ₹24,000
        categoryId: catByName.get('Housing & Rent'),
        merchant: 'Greenview Residency',
        description: 'Monthly Apartment Rent',
        occurredAt: dayAgo(3)
      },
      {
        walletId: upiWallet._id,
        type: 'expense' as const,
        amountPaise: 425000, // ₹4,250
        categoryId: catByName.get('Food & Dining'),
        merchant: 'Cafe Aroma & Swiggy',
        description: 'Dining and coffee orders',
        occurredAt: dayAgo(2)
      },
      {
        walletId: upiWallet._id,
        type: 'expense' as const,
        amountPaise: 318000, // ₹3,180
        categoryId: catByName.get('Groceries'),
        merchant: 'Fresh Mart',
        description: 'Weekly groceries & produce',
        occurredAt: dayAgo(2)
      },
      {
        walletId: cashWallet._id,
        type: 'expense' as const,
        amountPaise: 145000, // ₹1,450
        categoryId: catByName.get('Transport & Fuel'),
        merchant: 'IndianOil & Metro',
        description: 'Fuel and metro smart card',
        occurredAt: dayAgo(1)
      },
      {
        walletId: upiWallet._id,
        type: 'expense' as const,
        amountPaise: 540000, // ₹5,400
        categoryId: catByName.get('Shopping'),
        merchant: 'Myntra & Electronics',
        description: 'Work desk accessories & apparel',
        occurredAt: dayAgo(1)
      }
    ];

    for (const tx of sampleTxs) {
      await TransactionModel.create({
        userId: user._id,
        walletId: tx.walletId,
        type: tx.type,
        amountPaise: tx.amountPaise,
        currency: 'INR',
        categoryId: tx.categoryId,
        merchant: tx.merchant,
        description: tx.description,
        occurredAt: tx.occurredAt,
        sourceTimezone: 'Asia/Kolkata',
        source: 'manual',
        status: 'posted'
      });
      const delta = tx.type === 'income' ? tx.amountPaise : -tx.amountPaise;
      await WalletModel.updateOne({ _id: tx.walletId }, { $inc: { currentBalancePaise: delta } });
    }

    const foodCatId = catByName.get('Food & Dining');
    const shoppingCatId = catByName.get('Shopping');
    if (foodCatId && shoppingCatId) {
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      await BudgetModel.create([
        {
          userId: user._id,
          categoryId: foodCatId,
          name: 'Food & Dining Monthly',
          period: 'monthly',
          limitPaise: 500000, // ₹5,000 (₹4,250 spent = 85% approaching!)
          startDate: monthStart,
          alertThresholdPercent: 75
        },
        {
          userId: user._id,
          categoryId: shoppingCatId,
          name: 'Shopping Cap',
          period: 'monthly',
          limitPaise: 450000, // ₹4,500 (₹5,400 spent = 120% exceeded!)
          startDate: monthStart,
          alertThresholdPercent: 75
        }
      ]);
    }

    const in2Days = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    const in4Days = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
    await BillModel.create({
      userId: user._id,
      name: 'BESCOM Electricity Bill',
      amountPaise: 215000,
      dueDate: in2Days,
      cadence: 'monthly',
      status: 'upcoming'
    });
    await SubscriptionModel.create([
      {
        userId: user._id,
        name: 'Cloud & Productivity Suite',
        merchant: 'Google One',
        amountPaise: 65000,
        cadence: 'monthly',
        nextRenewalDate: in4Days,
        status: 'active'
      },
      {
        userId: user._id,
        name: 'Streaming Bundle',
        merchant: 'Netflix / Spotify',
        amountPaise: 84900,
        cadence: 'monthly',
        nextRenewalDate: in4Days,
        status: 'active'
      }
    ]);
    await SavingsGoalModel.create({
      userId: user._id,
      name: '6-Month Emergency Fund',
      targetAmountPaise: 30000000, // ₹3,00,000
      currentSavedPaise: savingsWallet.currentBalancePaise,
      linkedWalletId: savingsWallet._id,
      status: 'active'
    });

    await evaluateBudgetsForUser(user._id.toString());
    await evaluateUpcomingRemindersForUser(user._id.toString());
  }

  console.log('FINORA seed complete. Demo credentials: demo@finora.app / FinoraDemo123');
  await disconnectDatabase();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
