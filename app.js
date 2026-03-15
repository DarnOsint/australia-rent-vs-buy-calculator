document.getElementById('calculator-form').addEventListener('submit', function (e) {
    e.preventDefault();
    calculate();
});

function formatCurrency(amount) {
    return '$' + Math.round(amount).toLocaleString('en-AU');
}

function estimateStampDuty(propertyPrice) {
    // Simplified NSW stamp duty schedule (used as a general Australian estimate)
    // Rates as of 2024-2025
    if (propertyPrice <= 16000) {
        return propertyPrice * 0.0125;
    } else if (propertyPrice <= 35000) {
        return 200 + (propertyPrice - 16000) * 0.015;
    } else if (propertyPrice <= 93000) {
        return 485 + (propertyPrice - 35000) * 0.0175;
    } else if (propertyPrice <= 351000) {
        return 1500 + (propertyPrice - 93000) * 0.035;
    } else if (propertyPrice <= 1168000) {
        return 10530 + (propertyPrice - 351000) * 0.045;
    } else {
        return 47295 + (propertyPrice - 1168000) * 0.055;
    }
}

function calculateMonthlyMortgage(principal, annualRate, years) {
    var monthlyRate = annualRate / 12;
    var numPayments = years * 12;
    if (monthlyRate === 0) {
        return principal / numPayments;
    }
    return principal * (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) /
        (Math.pow(1 + monthlyRate, numPayments) - 1);
}

function getMortgageBalanceAfterYear(principal, annualRate, years, yearNumber) {
    var monthlyRate = annualRate / 12;
    var numPayments = years * 12;
    var monthsPaid = yearNumber * 12;

    if (monthlyRate === 0) {
        return principal - (principal / numPayments) * monthsPaid;
    }

    var balance = principal * Math.pow(1 + monthlyRate, monthsPaid) -
        calculateMonthlyMortgage(principal, annualRate, years) *
        (Math.pow(1 + monthlyRate, monthsPaid) - 1) / monthlyRate;

    return Math.max(0, balance);
}

function calculate() {
    // Read inputs
    var propertyPrice = parseFloat(document.getElementById('propertyPrice').value);
    var deposit = parseFloat(document.getElementById('depositAmount').value);
    var mortgageRate = parseFloat(document.getElementById('mortgageRate').value) / 100;
    var loanTerm = parseInt(document.getElementById('loanTerm').value);
    var weeklyRent = parseFloat(document.getElementById('weeklyRent').value);
    var rentIncrease = parseFloat(document.getElementById('rentIncrease').value) / 100;
    var propertyGrowth = parseFloat(document.getElementById('propertyGrowth').value) / 100;
    var investmentReturn = parseFloat(document.getElementById('investmentReturn').value) / 100;
    var timeHorizon = parseInt(document.getElementById('timeHorizon').value);

    // Buying calculations
    var loanAmount = propertyPrice - deposit;
    var stampDuty = estimateStampDuty(propertyPrice);
    var monthlyMortgage = calculateMonthlyMortgage(loanAmount, mortgageRate, loanTerm);
    var annualMortgage = monthlyMortgage * 12;

    // Annual ongoing costs for buyer (as rates of property value)
    var councilRatesRate = 0.004;   // ~0.4% of property value
    var homeInsuranceRate = 0.003;  // ~0.3% of property value
    var maintenanceRate = 0.01;     // 1% of property value

    // Renter's insurance (flat annual amount)
    var renterInsurance = 400;

    // Upfront cost for buyer: deposit + stamp duty
    var buyerUpfrontCost = deposit + stampDuty;

    // Year-by-year tracking
    var yearData = [];
    var buyingTotalCost = stampDuty; // start with stamp duty
    var rentingTotalCost = 0;
    var renterPortfolio = deposit + stampDuty; // renter invests the deposit + stamp duty money
    var breakEvenYear = null;

    for (var year = 1; year <= timeHorizon; year++) {
        // Property value at end of this year
        var currentPropertyValue = propertyPrice * Math.pow(1 + propertyGrowth, year);

        // Mortgage balance at end of this year
        var effectiveYear = Math.min(year, loanTerm);
        var mortgageBalance = year >= loanTerm ? 0 : getMortgageBalanceAfterYear(loanAmount, mortgageRate, loanTerm, year);

        // Buyer annual costs this year (use start-of-year property value for rates)
        var startOfYearValue = propertyPrice * Math.pow(1 + propertyGrowth, year - 1);
        var annualCouncilRates = startOfYearValue * councilRatesRate;
        var annualHomeInsurance = startOfYearValue * homeInsuranceRate;
        var annualMaintenance = startOfYearValue * maintenanceRate;

        var buyerAnnualCost = annualMortgage + annualCouncilRates + annualHomeInsurance + annualMaintenance;
        if (year > loanTerm) {
            buyerAnnualCost = annualCouncilRates + annualHomeInsurance + annualMaintenance;
        }
        buyingTotalCost += buyerAnnualCost;

        // Buyer net wealth: property value minus remaining mortgage
        var buyerNetWealth = currentPropertyValue - mortgageBalance;

        // Renter annual costs this year
        var currentWeeklyRent = weeklyRent * Math.pow(1 + rentIncrease, year - 1);
        var annualRent = currentWeeklyRent * 52;
        var renterAnnualCost = annualRent + renterInsurance;
        rentingTotalCost += renterAnnualCost;

        // Renter invests the difference between buyer costs and renter costs
        var annualSavings = buyerAnnualCost - renterAnnualCost;

        // Grow existing portfolio, then add savings (simplified end-of-year contribution)
        renterPortfolio = renterPortfolio * (1 + investmentReturn);
        if (annualSavings > 0) {
            renterPortfolio += annualSavings;
        }

        // Renter net wealth is just their portfolio
        var renterNetWealth = renterPortfolio;

        // Difference: positive means buying is better
        var difference = buyerNetWealth - renterNetWealth;

        // Break-even detection
        if (breakEvenYear === null && difference > 0) {
            breakEvenYear = year;
        }

        yearData.push({
            year: year,
            propertyValue: currentPropertyValue,
            mortgageBalance: mortgageBalance,
            buyerNetWealth: buyerNetWealth,
            annualRent: annualRent,
            renterPortfolio: renterPortfolio,
            renterNetWealth: renterNetWealth,
            difference: difference
        });
    }

    // Final values
    var finalData = yearData[yearData.length - 1];

    // Update summary cards
    document.getElementById('buyingTotalCost').textContent = formatCurrency(buyingTotalCost);
    document.getElementById('propertyValue').textContent = formatCurrency(finalData.propertyValue);
    document.getElementById('remainingMortgage').textContent = formatCurrency(finalData.mortgageBalance);
    document.getElementById('buyingNetWealth').textContent = formatCurrency(finalData.buyerNetWealth);

    document.getElementById('rentingTotalCost').textContent = formatCurrency(rentingTotalCost);
    document.getElementById('investmentPortfolio').textContent = formatCurrency(finalData.renterPortfolio);
    document.getElementById('rentingNetWealth').textContent = formatCurrency(finalData.renterNetWealth);

    // Verdict
    var verdictCard = document.getElementById('verdictCard');
    var verdictText = document.getElementById('verdictText');
    var breakEvenText = document.getElementById('breakEvenText');
    var wealthDiff = finalData.buyerNetWealth - finalData.renterNetWealth;

    verdictCard.classList.remove('buy-wins', 'rent-wins');

    if (wealthDiff > 0) {
        verdictCard.classList.add('buy-wins');
        verdictText.textContent = 'Buying comes out ahead by ' + formatCurrency(Math.abs(wealthDiff)) +
            ' over ' + timeHorizon + ' years. Based on your inputs, purchasing this property is the stronger financial move.';
    } else if (wealthDiff < 0) {
        verdictCard.classList.add('rent-wins');
        verdictText.textContent = 'Renting comes out ahead by ' + formatCurrency(Math.abs(wealthDiff)) +
            ' over ' + timeHorizon + ' years. Based on your inputs, renting and investing the difference is the stronger financial move.';
    } else {
        verdictText.textContent = 'Buying and renting are approximately equal over ' + timeHorizon + ' years with these assumptions.';
    }

    if (breakEvenYear !== null) {
        breakEvenText.textContent = 'Break-even year: Year ' + breakEvenYear +
            '. This is when the buyer\'s net wealth first overtakes the renter\'s.';
    } else {
        breakEvenText.textContent = 'No break-even point was reached within the ' + timeHorizon +
            '-year time horizon. Renting remained financially ahead throughout.';
    }

    // Build table
    var tbody = document.getElementById('comparisonBody');
    tbody.innerHTML = '';

    for (var i = 0; i < yearData.length; i++) {
        var d = yearData[i];
        var row = document.createElement('tr');
        var diffClass = d.difference >= 0 ? 'positive' : 'negative';
        var diffPrefix = d.difference >= 0 ? '+' : '';

        row.innerHTML =
            '<td>' + d.year + '</td>' +
            '<td>' + formatCurrency(d.propertyValue) + '</td>' +
            '<td>' + formatCurrency(d.mortgageBalance) + '</td>' +
            '<td>' + formatCurrency(d.buyerNetWealth) + '</td>' +
            '<td>' + formatCurrency(d.annualRent) + '</td>' +
            '<td>' + formatCurrency(d.renterPortfolio) + '</td>' +
            '<td>' + formatCurrency(d.renterNetWealth) + '</td>' +
            '<td class="' + diffClass + '">' + diffPrefix + formatCurrency(d.difference) + '</td>';

        tbody.appendChild(row);
    }

    // Show results
    document.getElementById('results').classList.remove('hidden');
    document.getElementById('results').scrollIntoView({ behavior: 'smooth' });
}
