// Python skills track: seven lessons in Python and pandas on the Meridian Mutual practice files (data/skills/py-data.js).
// Each step runs the learner's code and `solution` in fresh namespaces (Pyodide 0.27.7: pandas 2.2.3, numpy 2.0.2)
// with the CSV files in the working directory, then compares every variable named in `check.vars`:
// DataFrames with assert_frame_equal (check_dtype=False, rtol=1e-6, check_like=True; index and axis names matter),
// Series with assert_series_equal (check_names=False), arrays with np.allclose, floats with math.isclose(rel_tol=1e-6).
// Every solution, an alternative correct solution and a plausible wrong solution per step, and each starter (which
// must not pass) were run under these rules in Python before publishing (see the verification notes in the build report).

export const TRACK = {
  id: 'python',
  title: 'Python for actuaries',
  blurb: 'Write real Python in your browser: present values and annuities, then pandas on a practice insurer\'s policies and claims, loss triangles and the chain ladder, seeded simulation of aggregate losses, and a life table.',
  lessons: [
    // ------------------------------------------------------------------ 1
    {
      id: 'py-basics', title: 'Python basics for actuaries', short: 'Python basics', minutes: 20, level: 'Beginner',
      intro: `
<p>Python is the everyday tool of modern actuarial teams: it reads the data, does the arithmetic and writes the report. This lesson uses plain Python only (no pandas yet) for the time value of money calculations you already know from Exam FM.</p>
<ul>
<li><b>Variables</b> hold values: <code>i = 0.05</code>. Names are case-sensitive.</li>
<li><b>Arithmetic</b>: <code>+ - * /</code>, and <code>**</code> for powers, so <code>(1 + i) ** -3</code> is the three-year discount factor.</li>
<li><b>Lists</b> hold sequences: <code>cfs = [100, 200, 300]</code>. <code>len(cfs)</code> is 3 and <code>cfs[0]</code> is the first item.</li>
<li><b>Loops</b> repeat work: <code>for t in range(1, 4):</code> runs with <code>t</code> = 1, 2, 3. The indented lines below it are the loop body.</li>
<li><b>Functions</b> package a calculation: <code>def f(x):</code> then an indented <code>return …</code>.</li>
</ul>
<p>Each step is checked by running your code and comparing the variables named in the task with a reference answer, so use exactly those names. <code>print()</code> anything you like along the way.</p>`,
      steps: [
        {
          id: 'py-basics-1', title: 'A premium calculation',
          body: `
<p>A pricing actuary builds a premium from a base rate and multiplicative factors, then loads it for expenses and profit.</p>
<ul>
<li>Base rate: <b>850</b></li>
<li>Territory factor: <b>1.15</b></li>
<li>Deductible factor: <b>0.92</b></li>
<li>Expense and profit load: <b>25%</b> of the gross premium</li>
</ul>
<p><b>Task:</b> store the pure premium (base rate times both factors) in <code>pure_premium</code>. Then store the gross premium in <code>gross_premium</code>, where the load is a share of the <i>gross</i>: <code>gross = pure / (1 - 0.25)</code>. Round <code>gross_premium</code> to 2 decimals with <code>round(x, 2)</code>; leave <code>pure_premium</code> unrounded.</p>`,
          files: [],
          starter: `base_rate = 850
territory_factor = 1.15
deductible_factor = 0.92
load = 0.25

pure_premium = 0
gross_premium = 0
print(pure_premium, gross_premium)
`,
          solution: `base_rate = 850
territory_factor = 1.15
deductible_factor = 0.92
load = 0.25

pure_premium = base_rate * territory_factor * deductible_factor
gross_premium = round(pure_premium / (1 - load), 2)
print(pure_premium, gross_premium)
`,
          check: { vars: ['pure_premium', 'gross_premium'] },
          hints: [
            '<p>Multiply the three numbers together for <code>pure_premium</code>.</p>',
            '<p>Divide, do not multiply: <code>pure_premium / (1 - load)</code>. Multiplying by <code>1.25</code> gives a load of only 20% of the gross.</p>',
            '<p><code>gross_premium = round(pure_premium / (1 - load), 2)</code></p>',
          ],
          takeaway: '<p>Loading "25% of gross" means dividing by 0.75, which adds 33.3% to the pure premium. Mixing up the two conventions is one of the most common pricing errors, so always ask which base a load is quoted on.</p>',
        },
        {
          id: 'py-basics-2', title: 'Present value with a loop',
          body: `
<p>A claim settlement pays these amounts at the <b>end</b> of years 1 to 5: <code>[1000, 1200, 1500, 1800, 2000]</code>. The interest rate is 4% a year.</p>
<p>The present value is the sum of each cash flow times <code>(1 + i) ** -t</code>, where <code>t</code> is the year it is paid.</p>
<p><b>Task:</b> store the present value in <code>pv</code> (a float, not rounded). Use a <code>for</code> loop over the years.</p>`,
          files: [],
          starter: `cash_flows = [1000, 1200, 1500, 1800, 2000]
i = 0.04

pv = 0
for t in range(1, len(cash_flows) + 1):
    cf = cash_flows[t - 1]
    # add the discounted cash flow to pv here

print(pv)
`,
          solution: `cash_flows = [1000, 1200, 1500, 1800, 2000]
i = 0.04

pv = 0
for t in range(1, len(cash_flows) + 1):
    cf = cash_flows[t - 1]
    pv = pv + cf * (1 + i) ** -t

print(pv)
`,
          check: { vars: ['pv'] },
          hints: [
            '<p>Inside the loop, add one discounted amount to <code>pv</code> each time round: <code>pv = pv + …</code> (or <code>pv += …</code>).</p>',
            '<p>The first payment is at <code>t = 1</code>, so it is discounted for one year, not zero.</p>',
            '<p><code>pv = pv + cf * (1 + i) ** -t</code>, indented to sit inside the loop.</p>',
          ],
          takeaway: '<p><code>enumerate(cash_flows, start=1)</code> gives the year and the amount together, and <code>sum(cf * v ** t for t, cf in …)</code> does the whole thing in one line. Loops are clearest while you learn; one-liners come later.</p>',
        },
        {
          id: 'py-basics-3', title: 'An annuity function',
          body: `
<p>The present value of 1 a year paid at the end of each of <code>n</code> years is the annuity-immediate <code>a(n) = v + v**2 + … + v**n</code>, with <code>v = 1 / (1 + i)</code>. Paid at the <b>start</b> of each year instead, it is the annuity-due, which equals <code>(1 + i) * a(n)</code>.</p>
<p><b>Task:</b> write a function <code>annuity_immediate(n, i)</code> that returns <code>a(n)</code> by summing the discount factors (not with the closed-form formula), and a function <code>annuity_due(n, i)</code>. Then store:</p>
<ul>
<li><code>a10</code> = <code>annuity_immediate(10, 0.05)</code></li>
<li><code>a10_due</code> = <code>annuity_due(10, 0.05)</code></li>
<li><code>a25</code> = <code>annuity_immediate(25, 0.03)</code></li>
</ul>
<p>No rounding. The checker compares the three numbers, so the functions themselves can be written any way you like.</p>`,
          files: [],
          starter: `def annuity_immediate(n, i):
    v = 1 / (1 + i)
    total = 0
    # loop over t = 1 .. n here
    return total


def annuity_due(n, i):
    return 0


a10 = annuity_immediate(10, 0.05)
a10_due = annuity_due(10, 0.05)
a25 = annuity_immediate(25, 0.03)
print(a10, a10_due, a25)
`,
          solution: `def annuity_immediate(n, i):
    v = 1 / (1 + i)
    total = 0
    for t in range(1, n + 1):
        total += v ** t
    return total


def annuity_due(n, i):
    return (1 + i) * annuity_immediate(n, i)


a10 = annuity_immediate(10, 0.05)
a10_due = annuity_due(10, 0.05)
a25 = annuity_immediate(25, 0.03)
print(a10, a10_due, a25)
`,
          check: { vars: ['a10', 'a10_due', 'a25'] },
          hints: [
            '<p><code>range(1, n + 1)</code> runs from 1 to <code>n</code> inclusive. <code>range(n)</code> would start at 0.</p>',
            '<p>Inside the loop: <code>total += v ** t</code>. The function for the annuity-due can call the first function.</p>',
            '<p><code>return (1 + i) * annuity_immediate(n, i)</code></p>',
          ],
          takeaway: '<p>Check a function against a known answer before trusting it: <code>(1 - v ** n) / i</code> should give the same number as your loop. Writing small, tested functions is how actuarial models stay correct as they grow.</p>',
        },
        {
          id: 'py-basics-4', title: 'A level premium',
          body: `
<p>A five-year contract is expected to pay these claim costs at the <b>end</b> of years 1 to 5: <code>[400, 420, 445, 470, 500]</code>. The insurer charges a level premium <code>P</code> at the <b>start</b> of each of the five years. At 4.5% interest, the premium balances the two sides:</p>
<p><code>P = PV(claims) / annuity_due(5)</code></p>
<p><b>Task:</b> store the present value of the claims in <code>pv_claims</code> (unrounded) and the level premium in <code>level_premium</code>, rounded to 2 decimals. The starter defines the annuity-due for you.</p>`,
          files: [],
          starter: `def annuity_due(n, i):
    v = 1 / (1 + i)
    return sum(v ** t for t in range(n))


claims = [400, 420, 445, 470, 500]
i = 0.045

pv_claims = 0
level_premium = 0
print(pv_claims, level_premium)
`,
          solution: `def annuity_due(n, i):
    v = 1 / (1 + i)
    return sum(v ** t for t in range(n))


claims = [400, 420, 445, 470, 500]
i = 0.045

v = 1 / (1 + i)
pv_claims = 0
for t, c in enumerate(claims, start=1):
    pv_claims += c * v ** t

level_premium = round(pv_claims / annuity_due(len(claims), i), 2)
print(pv_claims, level_premium)
`,
          check: { vars: ['pv_claims', 'level_premium'] },
          hints: [
            '<p>Discount the claims exactly as in the present value step: claim number <code>t</code> (counting from 1) is discounted for <code>t</code> years.</p>',
            '<p><code>annuity_due(5, 0.045)</code> sums <code>v ** 0</code> to <code>v ** 4</code>, one factor per premium date.</p>',
            '<p><code>level_premium = round(pv_claims / annuity_due(5, i), 2)</code></p>',
          ],
          takeaway: '<p>This is the equivalence principle: premiums and benefits have equal present value at the start. The level premium sits between the first and last expected claim, because early premiums pre-fund later, larger claims.</p>',
        },
      ],
    },
    // ------------------------------------------------------------------ 2
    {
      id: 'py-pandas', title: 'pandas basics', short: 'pandas basics', minutes: 20, level: 'Beginner',
      intro: `
<p><b>pandas</b> is Python's spreadsheet: a <b>DataFrame</b> is a table with named columns and a row <b>index</b> (the row labels shown on the left). A single column is a <b>Series</b>.</p>
<p>Meridian Mutual is an invented insurer that writes <b>Auto</b>, <b>Home</b> and <b>Commercial</b> policies in five states. Its data is in CSV files next to your code (see the files panel); <code>pd.read_csv('policies.csv')</code> loads one.</p>
<ul>
<li><code>df.head()</code>, <code>df.shape</code>, <code>df.dtypes</code> and <code>df.columns</code> show what you loaded.</li>
<li><code>df['col']</code> selects one column; <code>df[['a', 'b']]</code> (note the double brackets) selects several.</li>
<li><code>df[condition]</code> keeps the rows where a True/False Series is True.</li>
</ul>
<p>When a task asks for a DataFrame, the checker compares the values, the column names and the row index, so read each task for what the index should be.</p>`,
      steps: [
        {
          id: 'py-pandas-1', title: 'Load and inspect',
          body: `
<p>Run the starter to see the first rows of the policy file.</p>
<p><b>Task:</b> store the number of rows in <code>n_rows</code> and the number of columns in <code>n_cols</code> (both integers), and a plain Python list of the column names, in file order, in <code>col_names</code>.</p>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
print(policies.head())
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
print(policies.head())

n_rows, n_cols = policies.shape
col_names = list(policies.columns)
print(n_rows, n_cols)
print(policies.dtypes)
`,
          check: { vars: ['n_rows', 'n_cols', 'col_names'] },
          hints: [
            '<p><code>policies.shape</code> is a pair <code>(rows, columns)</code>. You can unpack it: <code>a, b = policies.shape</code>.</p>',
            '<p><code>policies.columns</code> is an Index; wrap it in <code>list(…)</code> to get a list.</p>',
          ],
          takeaway: '<p>Always look at <code>shape</code> and <code>dtypes</code> after loading. Here the dates come in as text (<code>object</code>); a later lesson converts them. A column of numbers read as text is the first sign of a dirty file.</p>',
        },
        {
          id: 'py-pandas-2', title: 'Select columns, filter rows',
          body: `
<p>A filter is a True/False Series: <code>policies['line'] == 'Auto'</code>. Combine conditions with <code>&amp;</code> (and) or <code>|</code> (or), and wrap each condition in parentheses.</p>
<p><b>Task:</b> store in <code>tx_auto</code> a DataFrame of the <b>Auto</b> policies written in <b>TX</b>, with three columns: <code>policy_id</code>, <code>holder_name</code>, <code>written_premium</code>. Keep the row labels pandas gives the filtered rows (do <b>not</b> reset the index).</p>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
is_auto = policies['line'] == 'Auto'
print(is_auto.head())

tx_auto = policies
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
tx_auto = policies[(policies['line'] == 'Auto') & (policies['state'] == 'TX')]
tx_auto = tx_auto[['policy_id', 'holder_name', 'written_premium']]
print(tx_auto)
`,
          check: { vars: ['tx_auto'] },
          hints: [
            "<p>Build two conditions, one on <code>line</code> and one on <code>state</code>, and join them with <code>&amp;</code>: <code>(policies['line'] == 'Auto') &amp; (policies['state'] == 'TX')</code>.</p>",
            "<p>Then select the three columns with double brackets: <code>tx_auto[['policy_id', 'holder_name', 'written_premium']]</code>.</p>",
            "<p><code>policies.loc[cond, ['policy_id', 'holder_name', 'written_premium']]</code> does both in one go.</p>",
          ],
          takeaway: '<p>Python\'s <code>and</code>/<code>or</code> do not work on Series; use <code>&amp;</code> and <code>|</code> with parentheses. <code>df.query("line == \'Auto\' and state == \'TX\'")</code> is a readable alternative.</p>',
        },
        {
          id: 'py-pandas-3', title: 'Sort and take the top rows',
          body: `
<p><code>df.sort_values('col', ascending=False)</code> sorts largest first, and <code>.head(n)</code> keeps the first <code>n</code> rows. Sorting keeps each row's original label, so the index ends up scrambled; <code>.reset_index(drop=True)</code> renumbers it 0, 1, 2, …</p>
<p><b>Task:</b> store in <code>top5</code> the five policies with the largest <code>written_premium</code>, largest first, with columns <code>policy_id</code>, <code>line</code>, <code>state</code>, <code>written_premium</code>, and the index reset to 0 to 4.</p>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
top5 = policies.head()
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
top5 = (policies.sort_values('written_premium', ascending=False)
        .head(5)[['policy_id', 'line', 'state', 'written_premium']]
        .reset_index(drop=True))
print(top5)
`,
          check: { vars: ['top5'] },
          hints: [
            "<p>Sort first: <code>policies.sort_values('written_premium', ascending=False)</code>.</p>",
            '<p>Chain <code>.head(5)</code>, the column selection, and <code>.reset_index(drop=True)</code>. Without <code>drop=True</code> the old labels become a new column called <code>index</code>.</p>',
            "<p><code>policies.nlargest(5, 'written_premium')</code> is a shortcut for sort-then-head.</p>",
          ],
          takeaway: '<p>All five are Commercial policies. A handful of large accounts can dominate a book, which is why actuaries look at concentration (and large-loss experience) separately.</p>',
        },
        {
          id: 'py-pandas-4', title: 'New columns',
          body: `
<p>Assigning to a new column name creates it, calculated row by row: <code>df['new'] = df['a'] / df['b']</code>.</p>
<p>Policies run for 6 or 12 months, so written premiums are not directly comparable. <b>Task:</b> add two columns to <code>policies</code> (keep all the original columns and the default index):</p>
<ul>
<li><code>monthly_premium</code>: written premium divided by the term in months</li>
<li><code>annual_premium</code>: the premium for a 12-month term at the same rate, <code>written_premium * 12 / term_months</code></li>
</ul>
<p>No rounding.</p>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
print(policies['term_months'].value_counts())
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
policies['monthly_premium'] = policies['written_premium'] / policies['term_months']
policies['annual_premium'] = policies['written_premium'] * 12 / policies['term_months']
print(policies.head())
`,
          check: { vars: ['policies'] },
          hints: [
            "<p>Divide one column by the other: <code>policies['written_premium'] / policies['term_months']</code>.</p>",
            "<p>Dividing by 12 is wrong for the six-month policies; use each row's own term.</p>",
            "<p><code>policies['annual_premium'] = policies['monthly_premium'] * 12</code> also works once the first column exists.</p>",
          ],
          takeaway: '<p>Annualising puts six-month and twelve-month policies on the same footing. Arithmetic between columns lines up row by row through the index, with no loop needed.</p>',
        },
      ],
    },
    // ------------------------------------------------------------------ 3
    {
      id: 'py-groupby', title: 'groupby, aggregation and merges', short: 'groupby and merge', minutes: 25, level: 'Intermediate',
      intro: `
<p>Most actuarial summaries are <b>split, apply, combine</b>: split the rows into groups, compute something for each, and put the results together. In pandas that is <code>df.groupby('col')</code> followed by an aggregation such as <code>.sum()</code>, <code>.mean()</code>, <code>.size()</code> or <code>.agg(…)</code>. The group keys become the index of the result, sorted.</p>
<p>Data spread across files is combined with <code>pd.merge(left, right, on='key')</code> (or <code>left.merge(right, on='key')</code>), the pandas version of a SQL join. <code>how='left'</code> keeps every left row even without a match.</p>`,
      steps: [
        {
          id: 'py-groupby-1', title: 'Counting with value_counts',
          body: `
<p><code>s.value_counts()</code> counts each distinct value in a Series, largest count first, and skips missing values (<code>NaN</code>). <code>s.isna()</code> marks the missing ones.</p>
<p><b>Task:</b> using <code>claims.csv</code>:</p>
<ul>
<li><code>claims_by_cause</code>: a Series of claim counts by cause, indexed by cause and <b>sorted alphabetically by cause</b> (missing causes excluded).</li>
<li><code>n_missing_cause</code>: the number of claims with no cause recorded (an integer).</li>
</ul>`,
          files: ['claims.csv'],
          starter: `import pandas as pd

claims = pd.read_csv('claims.csv')
print(claims['cause'].value_counts())
`,
          solution: `import pandas as pd

claims = pd.read_csv('claims.csv')
claims_by_cause = claims['cause'].value_counts().sort_index()
n_missing_cause = int(claims['cause'].isna().sum())
print(claims_by_cause)
print(n_missing_cause)
`,
          check: { vars: ['claims_by_cause', 'n_missing_cause'] },
          hints: [
            '<p><code>.sort_index()</code> sorts a Series by its labels instead of its values.</p>',
            "<p>Summing a True/False Series counts the Trues: <code>claims['cause'].isna().sum()</code>.</p>",
            "<p><code>claims.groupby('cause').size()</code> gives the same counts, already sorted by cause.</p>",
          ],
          takeaway: "<p>Check missing values before grouping: <code>groupby</code> and <code>value_counts</code> drop <code>NaN</code> keys silently, so totals by cause will not add up to the claim count. <code>value_counts(dropna=False)</code> shows them.</p>",
        },
        {
          id: 'py-groupby-2', title: 'Premium by line',
          body: `
<p><b>Named aggregation</b> builds several summary columns at once and names them:</p>
<p><code>df.groupby('line').agg(total=('written_premium', 'sum'), n=('policy_id', 'count'))</code></p>
<p><b>Task:</b> store in <code>by_line</code> a DataFrame indexed by <code>line</code> (the groupby default) with three columns:</p>
<ul>
<li><code>policies</code>: the number of policies</li>
<li><code>premium</code>: total written premium</li>
<li><code>avg_premium</code>: average written premium, rounded to 2 decimals</li>
</ul>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
print(policies.groupby('line')['written_premium'].sum())
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
by_line = policies.groupby('line').agg(
    policies=('policy_id', 'count'),
    premium=('written_premium', 'sum'),
    avg_premium=('written_premium', 'mean'),
)
by_line['avg_premium'] = by_line['avg_premium'].round(2)
print(by_line)
`,
          check: { vars: ['by_line'] },
          hints: [
            "<p>Each named aggregation is <code>new_name=('column', 'function')</code>; the functions here are <code>'count'</code>, <code>'sum'</code> and <code>'mean'</code>.</p>",
            "<p>Round afterwards: <code>by_line['avg_premium'] = by_line['avg_premium'].round(2)</code>.</p>",
          ],
          takeaway: '<p>Commercial has far fewer policies but much larger premiums. Counts and totals tell different stories; report both, and the average that links them.</p>',
        },
        {
          id: 'py-groupby-3', title: 'Claim frequency by line',
          body: `
<p><code>claims.csv</code> has a <code>policy_id</code> but no line of business, so merge the policy details on first.</p>
<p><b>Claim frequency</b> here is claims per policy: the number of claims on a line divided by the number of policies written on that line.</p>
<p><b>Task:</b> store in <code>freq</code> a DataFrame indexed by <code>line</code> (sorted, as groupby gives it) with three columns: <code>policies</code> (count of policies), <code>claims</code> (count of claims) and <code>frequency</code> (claims divided by policies, rounded to 4 decimals).</p>`,
          files: ['policies.csv', 'claims.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
claims = pd.read_csv('claims.csv')

merged = claims.merge(policies[['policy_id', 'line']], on='policy_id')
print(merged.head())
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
claims = pd.read_csv('claims.csv')

merged = claims.merge(policies[['policy_id', 'line']], on='policy_id')
freq = pd.DataFrame({
    'policies': policies.groupby('line').size(),
    'claims': merged.groupby('line').size(),
})
freq['frequency'] = (freq['claims'] / freq['policies']).round(4)
print(freq)
`,
          check: { vars: ['freq'] },
          hints: [
            "<p>Count policies from <code>policies</code> and claims from <code>merged</code>, each grouped by <code>line</code>. Counting the merged table gives claims, not policies: policies with no claims are not in it.</p>",
            "<p><code>pd.DataFrame({'policies': s1, 'claims': s2})</code> lines two Series up on their index (the line).</p>",
            "<p><code>freq['frequency'] = (freq['claims'] / freq['policies']).round(4)</code></p>",
          ],
          takeaway: '<p>A proper frequency uses earned exposure (policy-years), not a count of policies, because six-month policies and policies written late in 2024 have had less time to produce claims. The next lesson builds the date tools to do that.</p>',
        },
        {
          id: 'py-groupby-4', title: 'Severity: paid per claim',
          body: `
<p><b>Severity</b> is the average cost per claim. Payments are recorded one row per payment, and a claim can have several, so average the <b>totals per claim</b>, not the individual payments.</p>
<p><b>Task:</b> using all three files, store:</p>
<ul>
<li><code>paid_by_line</code>: a Series of total paid (sum of <code>amount</code>) by line</li>
<li><code>severity</code>: a Series of total paid divided by the number of claims on that line (every claim in <code>claims.csv</code>, paid or not), rounded to 2 decimals</li>
</ul>
<p>Both indexed by line, sorted alphabetically.</p>`,
          files: ['payments.csv', 'claims.csv', 'policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv')
claims = pd.read_csv('claims.csv')
payments = pd.read_csv('payments.csv')

claims = claims.merge(policies[['policy_id', 'line']], on='policy_id')
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv')
claims = pd.read_csv('claims.csv')
payments = pd.read_csv('payments.csv')

claims = claims.merge(policies[['policy_id', 'line']], on='policy_id')
pay = payments.merge(claims[['claim_id', 'line']], on='claim_id')

paid_by_line = pay.groupby('line')['amount'].sum()
claim_counts = claims.groupby('line').size()
severity = (paid_by_line / claim_counts).round(2)
print(paid_by_line)
print(severity)
`,
          check: { vars: ['paid_by_line', 'severity'] },
          hints: [
            "<p>Merge <code>payments</code> with the claims (which now carry <code>line</code>) on <code>claim_id</code>, then <code>groupby('line')['amount'].sum()</code>.</p>",
            "<p>The divisor is <code>claims.groupby('line').size()</code>. Dividing two Series lines them up by line automatically.</p>",
            "<p><code>pay.groupby('line')['amount'].mean()</code> is the average <i>payment</i>, which is smaller than the average claim because claims are paid in instalments.</p>",
          ],
          takeaway: '<p>Frequency times severity is the pure premium per policy. Paid severity understates the final cost, because open claims will keep paying; the reserving lesson projects paid amounts to their ultimate value.</p>',
        },
      ],
    },
    // ------------------------------------------------------------------ 4
    {
      id: 'py-dates', title: 'Dates and earned premium', short: 'Dates', minutes: 25, level: 'Intermediate',
      intro: `
<p>CSV files store dates as text. <code>pd.to_datetime(df['col'])</code> converts a column to real dates (dtype <code>datetime64</code>), or pass <code>parse_dates=['col']</code> to <code>read_csv</code>. Then:</p>
<ul>
<li><code>s.dt.year</code>, <code>s.dt.month</code> pull out parts of each date.</li>
<li>Subtracting two date columns gives durations (<code>timedelta64</code>); <code>.dt.days</code> turns them into whole days.</li>
<li><code>pd.Timestamp('2023-01-01')</code> is a single date to compare with, and <code>date + pd.DateOffset(months=6)</code> moves a date by calendar months.</li>
</ul>`,
      steps: [
        {
          id: 'py-dates-1', title: 'Accident year and report lag',
          body: `
<p>The <b>accident year</b> is the calendar year of the accident date; the <b>report lag</b> is the number of days from accident to report.</p>
<p><b>Task:</b> load <code>claims.csv</code> into <code>claims</code> and convert <code>accident_date</code> and <code>report_date</code> to datetimes (in place, same column names). Add two integer columns: <code>accident_year</code> and <code>report_lag</code> (days). Keep every other column and the default index.</p>`,
          files: ['claims.csv'],
          starter: `import pandas as pd

claims = pd.read_csv('claims.csv')
print(claims.dtypes)
`,
          solution: `import pandas as pd

claims = pd.read_csv('claims.csv')
claims['accident_date'] = pd.to_datetime(claims['accident_date'])
claims['report_date'] = pd.to_datetime(claims['report_date'])
claims['accident_year'] = claims['accident_date'].dt.year
claims['report_lag'] = (claims['report_date'] - claims['accident_date']).dt.days
print(claims.head())
print(claims.dtypes)
`,
          check: { vars: ['claims'] },
          hints: [
            "<p><code>claims['accident_date'] = pd.to_datetime(claims['accident_date'])</code>, and the same for <code>report_date</code>.</p>",
            "<p>Subtract the two date columns, then take <code>.dt.days</code>. Subtracting <code>.dt.day</code> values (day of the month) would give nonsense across month ends.</p>",
          ],
          takeaway: '<p>Accident year is the main axis of reserving: losses are grouped by the year the accident happened, whatever year they were reported or paid.</p>',
        },
        {
          id: 'py-dates-2', title: 'Late reports and lag by line',
          body: `
<p>A claim reported in a later calendar year than its accident was <b>incurred but not reported</b> (IBNR) at the earlier year-end.</p>
<p><b>Task:</b></p>
<ul>
<li><code>n_late</code>: the number of claims whose report year is later than the accident year (an integer).</li>
<li><code>avg_lag_by_line</code>: a Series of the average report lag in days by line of business (merge <code>policies.csv</code> for the line), rounded to 1 decimal, indexed by line in alphabetical order.</li>
</ul>`,
          files: ['claims.csv', 'policies.csv'],
          starter: `import pandas as pd

claims = pd.read_csv('claims.csv', parse_dates=['accident_date', 'report_date'])
policies = pd.read_csv('policies.csv')
claims['report_lag'] = (claims['report_date'] - claims['accident_date']).dt.days
`,
          solution: `import pandas as pd

claims = pd.read_csv('claims.csv', parse_dates=['accident_date', 'report_date'])
policies = pd.read_csv('policies.csv')
claims['report_lag'] = (claims['report_date'] - claims['accident_date']).dt.days

late = claims['report_date'].dt.year > claims['accident_date'].dt.year
n_late = int(late.sum())

merged = claims.merge(policies[['policy_id', 'line']], on='policy_id')
avg_lag_by_line = merged.groupby('line')['report_lag'].mean().round(1)
print(n_late)
print(avg_lag_by_line)
`,
          check: { vars: ['n_late', 'avg_lag_by_line'] },
          hints: [
            "<p>Compare years, not lags: <code>claims['report_date'].dt.year &gt; claims['accident_date'].dt.year</code>, then <code>.sum()</code> the True values.</p>",
            "<p>A long lag is not the same as crossing a year-end: an accident on 28 December reported on 3 January is late by only six days.</p>",
            "<p>Merge on <code>policy_id</code>, then <code>groupby('line')['report_lag'].mean().round(1)</code>.</p>",
          ],
          takeaway: '<p>A long average lag in one line signals more IBNR to hold for it. Averages are pulled up by a few very late reports, so look at <code>describe()</code> or a percentile too.</p>',
        },
        {
          id: 'py-dates-3', title: 'Expiry dates',
          body: `
<p>A policy expires <code>term_months</code> calendar months after it starts. <code>pd.DateOffset(months=m)</code> adds whole months, but it takes one number, so pair each date with its own term:</p>
<p><code>[d + pd.DateOffset(months=m) for d, m in zip(dates, terms)]</code></p>
<p><b>Task:</b> load <code>policies.csv</code> into <code>policies</code> with <code>effective_date</code> as a datetime. Add <code>expiry</code> (a datetime column) and <code>term_days</code>, the whole number of days from the effective date to expiry. Keep the other columns and the default index.</p>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv', parse_dates=['effective_date'])
d = policies['effective_date'].iloc[0]
print(d, d + pd.DateOffset(months=6))
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv', parse_dates=['effective_date'])
policies['expiry'] = [d + pd.DateOffset(months=int(m))
                      for d, m in zip(policies['effective_date'], policies['term_months'])]
policies['expiry'] = pd.to_datetime(policies['expiry'])
policies['term_days'] = (policies['expiry'] - policies['effective_date']).dt.days
print(policies.head())
`,
          check: { vars: ['policies'] },
          hints: [
            "<p>Assign the list comprehension straight to <code>policies['expiry']</code>; pandas turns a list of timestamps into a datetime column.</p>",
            "<p><code>term_days</code> is <code>(policies['expiry'] - policies['effective_date']).dt.days</code>: 365 or 366 for annual policies, 181 to 184 for six-month ones.</p>",
            "<p>Do not use <code>term_months * 30</code>: months have different lengths, and earned premium needs the real days.</p>",
          ],
          takeaway: '<p>Calendar arithmetic is fiddly: adding a month to 31 January has no single right answer. Every effective date in this file falls on or before the 28th, so the expiry is unambiguous, but check the edge cases in real data.</p>',
        },
        {
          id: 'py-dates-4', title: 'Earned premium for 2023',
          body: `
<p>Written premium is <b>earned</b> evenly over the term. For each policy, with dates as Timestamps:</p>
<ul>
<li><code>start = max(effective_date, 2023-01-01)</code> and <code>end = min(expiry, 2024-01-01)</code></li>
<li><code>days_2023 = (end - start)</code> in days, but never below 0 (policies not in force in 2023 earn nothing)</li>
<li><code>earned_2023 = written_premium * days_2023 / term_days</code></li>
</ul>
<p>Row by row, <code>s.clip(lower=x)</code> is a max with <code>x</code> and <code>s.clip(upper=x)</code> a min. The starter computes <code>expiry</code> and <code>term_days</code> as in the last step.</p>
<p><b>Task:</b> store in <code>earned_2023</code> a Series of total 2023 earned premium by line, rounded to 2 decimals, indexed by line in alphabetical order.</p>`,
          files: ['policies.csv'],
          starter: `import pandas as pd

policies = pd.read_csv('policies.csv', parse_dates=['effective_date'])
policies['expiry'] = pd.to_datetime([d + pd.DateOffset(months=int(m))
                      for d, m in zip(policies['effective_date'], policies['term_months'])])
policies['term_days'] = (policies['expiry'] - policies['effective_date']).dt.days

year_start = pd.Timestamp('2023-01-01')
year_end = pd.Timestamp('2024-01-01')
`,
          solution: `import pandas as pd

policies = pd.read_csv('policies.csv', parse_dates=['effective_date'])
policies['expiry'] = pd.to_datetime([d + pd.DateOffset(months=int(m))
                      for d, m in zip(policies['effective_date'], policies['term_months'])])
policies['term_days'] = (policies['expiry'] - policies['effective_date']).dt.days

year_start = pd.Timestamp('2023-01-01')
year_end = pd.Timestamp('2024-01-01')

start = policies['effective_date'].clip(lower=year_start)
end = policies['expiry'].clip(upper=year_end)
days_2023 = (end - start).dt.days.clip(lower=0)
policies['earned_2023'] = policies['written_premium'] * days_2023 / policies['term_days']

earned_2023 = policies.groupby('line')['earned_2023'].sum().round(2)
print(earned_2023)
`,
          check: { vars: ['earned_2023'] },
          hints: [
            "<p><code>start = policies['effective_date'].clip(lower=year_start)</code> and <code>end = policies['expiry'].clip(upper=year_end)</code>.</p>",
            "<p>Policies that expired before 2023, or start after it, give a negative number of days; <code>.clip(lower=0)</code> on the days fixes that.</p>",
            "<p>Compute earned premium per policy as a column, then <code>groupby('line')[…].sum().round(2)</code>. Divide by <code>term_days</code>, not 365: six-month policies earn over about 182 days.</p>",
          ],
          takeaway: '<p>Earned premium is the denominator of every loss ratio. A policy written on 1 July 2023 for 12 months earns about half its premium in 2023 and half in 2024. The same calculation in the SQL track gives the same totals.</p>',
        },
      ],
    },
    // ------------------------------------------------------------------ 5
    {
      id: 'py-triangles', title: 'Loss development triangles', short: 'Triangles', minutes: 30, level: 'Advanced',
      intro: `
<p>A <b>development triangle</b> tracks each accident year's losses as they mature. Rows are accident years; columns are <b>development years</b> (1 = the accident year itself, 2 = the year after, …). The data is valued at 2024-12-31, so accident year 2021 has four development years and 2024 has one, giving the triangle shape.</p>
<p><code>triangle.csv</code> holds the paid amounts already summed by accident year and development year (built from <code>payments.csv</code> and <code>claims.csv</code>). The <b>chain-ladder</b> method then:</p>
<ul>
<li>accumulates the payments across development years,</li>
<li>measures how much cumulative paid grows from one year to the next (age-to-age factors),</li>
<li>chains the factors together to project each accident year to its <b>ultimate</b> value.</li>
</ul>
<p>Missing cells (the future) are <code>NaN</code>. pandas skips <code>NaN</code> in sums and means, which is exactly what a triangle needs.</p>`,
      steps: [
        {
          id: 'py-triangles-1', title: 'Pivot to a cumulative triangle',
          body: `
<p><code>df.pivot_table(index='a', columns='b', values='v', aggfunc='sum')</code> turns long data into a grid. <code>grid.cumsum(axis=1)</code> then accumulates along each row.</p>
<p><b>Task:</b> store in <code>cum</code> the cumulative paid triangle: one row per <code>accident_year</code> (the index, named <code>accident_year</code>), one column per <code>dev</code> (1 to 4, columns named <code>dev</code>, which <code>pivot_table</code> does for you), cumulative paid in each cell and <code>NaN</code> below the diagonal.</p>`,
          files: ['triangle.csv'],
          starter: `import pandas as pd

tri = pd.read_csv('triangle.csv')
print(tri)
`,
          solution: `import pandas as pd

tri = pd.read_csv('triangle.csv')
incremental = tri.pivot_table(index='accident_year', columns='dev',
                              values='incremental_paid', aggfunc='sum')
cum = incremental.cumsum(axis=1)
print(cum)
`,
          check: { vars: ['cum'] },
          hints: [
            "<p><code>tri.pivot_table(index='accident_year', columns='dev', values='incremental_paid', aggfunc='sum')</code> gives the incremental triangle.</p>",
            '<p><code>.cumsum(axis=1)</code> runs across the columns; the default <code>axis=0</code> would accumulate down the accident years instead.</p>',
          ],
          takeaway: '<p>Cumulative paid for 2022 more than doubles between development years 1 and 2. Reading across a row shows how slowly an accident year settles; reading down a column compares years at the same age.</p>',
        },
        {
          id: 'py-triangles-2', title: 'Age-to-age factors',
          body: `
<p>The <b>age-to-age factor</b> from development year <code>j</code> to <code>j + 1</code> is <code>cum[j + 1] / cum[j]</code> for each accident year. <code>cum.shift(-1, axis=1)</code> moves every row one column to the left, so dividing it by <code>cum</code> gives all the factors at once, labelled by the starting year <code>j</code>.</p>
<p><b>Task:</b> (the starter builds <code>cum</code>)</p>
<ul>
<li><code>ata</code>: a DataFrame with the same index as <code>cum</code> and columns 1, 2, 3 (still named <code>dev</code>), where column <code>j</code> is the factor from <code>j</code> to <code>j + 1</code>. Keep the <code>NaN</code> cells; drop column 4, which has no next year.</li>
<li><code>simple_avg</code>: a Series of the simple average factor for each column of <code>ata</code> (index 1, 2, 3).</li>
</ul>`,
          files: ['triangle.csv'],
          starter: `import pandas as pd

tri = pd.read_csv('triangle.csv')
cum = tri.pivot_table(index='accident_year', columns='dev',
                      values='incremental_paid', aggfunc='sum').cumsum(axis=1)
print(cum.shift(-1, axis=1))
`,
          solution: `import pandas as pd

tri = pd.read_csv('triangle.csv')
cum = tri.pivot_table(index='accident_year', columns='dev',
                      values='incremental_paid', aggfunc='sum').cumsum(axis=1)

ata = (cum.shift(-1, axis=1) / cum).drop(columns=4)
simple_avg = ata.mean()
print(ata)
print(simple_avg)
`,
          check: { vars: ['ata', 'simple_avg'] },
          hints: [
            '<p><code>cum.shift(-1, axis=1) / cum</code> divides each cell by the one to its left after the shift, that is, next year over this year.</p>',
            '<p><code>.drop(columns=4)</code> removes the last column, which is all <code>NaN</code>. If you build <code>ata</code> another way, set <code>ata.columns.name = \'dev\'</code> so the column axis keeps its name.</p>',
            '<p><code>ata.mean()</code> averages each column and skips <code>NaN</code>.</p>',
          ],
          takeaway: '<p>The simple average gives every accident year the same weight, so a small year with an odd factor moves it as much as a large one. The next step weights by volume instead.</p>',
        },
        {
          id: 'py-triangles-3', title: 'Volume-weighted factors and CDFs',
          body: `
<p>The <b>volume-weighted</b> factor from <code>j</code> to <code>j + 1</code> is the sum of <code>cum[j + 1]</code> divided by the sum of <code>cum[j]</code>, over the accident years that have <b>both</b> values.</p>
<p>The <b>cumulative development factor</b> (CDF) from development year <code>j</code> to ultimate multiplies every factor from <code>j</code> onward. Assume no development after year 4 (a tail factor of 1), so <code>cdf[4] = 1</code>, <code>cdf[3] = f3</code>, <code>cdf[2] = f2 * f3</code>, <code>cdf[1] = f1 * f2 * f3</code>. That is a cumulative product taken from the end: reverse, <code>.cumprod()</code>, reverse back.</p>
<p><b>Task:</b></p>
<ul>
<li><code>vw</code>: a Series of volume-weighted factors, index 1, 2, 3.</li>
<li><code>cdf</code>: a Series of CDFs, index 1, 2, 3, 4 in ascending order, with <code>cdf[4] = 1.0</code>.</li>
</ul>`,
          files: ['triangle.csv'],
          starter: `import pandas as pd

tri = pd.read_csv('triangle.csv')
cum = tri.pivot_table(index='accident_year', columns='dev',
                      values='incremental_paid', aggfunc='sum').cumsum(axis=1)
`,
          solution: `import pandas as pd

tri = pd.read_csv('triangle.csv')
cum = tri.pivot_table(index='accident_year', columns='dev',
                      values='incremental_paid', aggfunc='sum').cumsum(axis=1)

vw = {}
for j in [1, 2, 3]:
    both = cum[j + 1].notna()
    vw[j] = cum.loc[both, j + 1].sum() / cum.loc[both, j].sum()
vw = pd.Series(vw)

cdf = vw[::-1].cumprod()[::-1]
cdf[4] = 1.0
print(vw)
print(cdf)
`,
          check: { vars: ['vw', 'cdf'] },
          hints: [
            "<p>For factor <code>j</code>, the accident years with both values are the ones where <code>cum[j + 1].notna()</code>. Summing all of <code>cum[j]</code> would include the latest year, which has no <code>j + 1</code> value yet, and understate the factor.</p>",
            '<p><code>vw[::-1]</code> reverses a Series; <code>.cumprod()</code> multiplies as it goes; reversing again restores the order 1, 2, 3.</p>',
            '<p>Add the tail with <code>cdf[4] = 1.0</code> (or <code>pd.concat([cdf, pd.Series({4: 1.0})])</code>).</p>',
          ],
          takeaway: '<p>The CDF for development year 1 is about 2.5: on this book, the payments in an accident year\'s first calendar year are only about 40% of what will eventually be paid. That is why the latest accident year carries the largest reserve.</p>',
        },
        {
          id: 'py-triangles-4', title: 'Ultimate losses and the reserve',
          body: `
<p>Each accident year's latest cumulative paid (the diagonal) is projected to ultimate with the CDF for its age: <code>ultimate = paid to date * cdf[age]</code>, where the age is the number of development years observed (4 for 2021, 1 for 2024). The <b>unpaid</b> estimate is <code>ultimate - paid to date</code>.</p>
<p>The starter builds <code>cum</code> and <code>cdf</code>. Useful pieces: <code>cum.ffill(axis=1).iloc[:, -1]</code> is the last non-missing value in each row, and <code>cum.notna().sum(axis=1)</code> counts the observed years.</p>
<p><b>Task:</b></p>
<ul>
<li><code>summary</code>: a DataFrame indexed by accident year (index named <code>accident_year</code>) with columns <code>paid</code>, <code>cdf</code>, <code>ultimate</code> and <code>unpaid</code>. No rounding.</li>
<li><code>total_unpaid</code>: the sum of the <code>unpaid</code> column, a float.</li>
</ul>`,
          files: ['triangle.csv'],
          starter: `import pandas as pd

tri = pd.read_csv('triangle.csv')
cum = tri.pivot_table(index='accident_year', columns='dev',
                      values='incremental_paid', aggfunc='sum').cumsum(axis=1)
nxt = cum.shift(-1, axis=1)
vw = (nxt.sum() / cum.where(nxt.notna()).sum()).drop(4)
cdf = vw[::-1].cumprod()[::-1]
cdf[4] = 1.0
print(cdf)
`,
          solution: `import pandas as pd

tri = pd.read_csv('triangle.csv')
cum = tri.pivot_table(index='accident_year', columns='dev',
                      values='incremental_paid', aggfunc='sum').cumsum(axis=1)
nxt = cum.shift(-1, axis=1)
vw = (nxt.sum() / cum.where(nxt.notna()).sum()).drop(4)
cdf = vw[::-1].cumprod()[::-1]
cdf[4] = 1.0

summary = pd.DataFrame({'paid': cum.ffill(axis=1).iloc[:, -1]})
age = cum.notna().sum(axis=1)
summary['cdf'] = age.map(cdf)
summary['ultimate'] = summary['paid'] * summary['cdf']
summary['unpaid'] = summary['ultimate'] - summary['paid']
total_unpaid = float(summary['unpaid'].sum())
print(summary)
print(round(total_unpaid, 2))
`,
          check: { vars: ['summary', 'total_unpaid'] },
          hints: [
            "<p>Start with <code>summary = pd.DataFrame({'paid': cum.ffill(axis=1).iloc[:, -1]})</code>; it inherits the <code>accident_year</code> index.</p>",
            "<p><code>age.map(cdf)</code> looks each age up in the <code>cdf</code> Series. Using <code>cdf.values</code> directly would match 2021 with the CDF for year 1, which is backwards.</p>",
            "<p><code>summary['ultimate'] = summary['paid'] * summary['cdf']</code>, <code>summary['unpaid'] = summary['ultimate'] - summary['paid']</code>, and <code>total_unpaid = summary['unpaid'].sum()</code>.</p>",
          ],
          takeaway: '<p>On a paid triangle, ultimate minus paid is the whole unpaid amount: case reserves on known claims plus IBNR. Subtracting the case reserves in <code>claims.csv</code> would isolate IBNR; here the adjusters\' case reserves for 2024 are larger than the paid chain ladder\'s whole unpaid estimate, a sign that one of the two is off. Actuaries run an incurred triangle and other methods alongside before choosing.</p>',
        },
      ],
    },
    // ------------------------------------------------------------------ 6
    {
      id: 'py-sim', title: 'Simulating aggregate losses with numpy', short: 'Simulation', minutes: 25, level: 'Advanced',
      intro: `
<p>When a formula for the distribution of total losses is out of reach, simulate it. <b>numpy</b> works on whole arrays at once, so a hundred thousand simulated years take a fraction of a second.</p>
<ul>
<li><code>rng = np.random.default_rng(seed)</code> creates a random generator. The same seed gives the same numbers every time, which makes results reproducible and lets the checker compare your answer exactly.</li>
<li><code>rng.poisson(lam, size=n)</code> draws claim counts; <code>rng.lognormal(mean=mu, sigma=s, size=n)</code> draws claim sizes, where <code>mu</code> and <code>s</code> are the mean and standard deviation of the <i>log</i> of the size.</li>
<li>Every draw moves the generator on, so the <b>order</b> of calls matters. Follow the order given in each task exactly.</li>
</ul>`,
      steps: [
        {
          id: 'py-sim-1', title: 'Seeded random numbers',
          body: `
<p><b>Task:</b> create <code>rng = np.random.default_rng(2024)</code>, then make exactly these two draws, in this order:</p>
<ul>
<li><code>counts</code>: 12 Poisson claim counts with mean 3: <code>rng.poisson(3, size=12)</code></li>
<li><code>sizes</code>: 5 lognormal claim sizes with <code>mean=7</code>, <code>sigma=1</code></li>
</ul>
<p>Then store <code>mean_count</code>, the average of <code>counts</code> (a float), and <code>largest</code>, the largest of <code>sizes</code>.</p>`,
          files: [],
          starter: `import numpy as np

rng = np.random.default_rng(2024)
`,
          solution: `import numpy as np

rng = np.random.default_rng(2024)
counts = rng.poisson(3, size=12)
sizes = rng.lognormal(mean=7, sigma=1, size=5)

mean_count = float(counts.mean())
largest = float(sizes.max())
print(counts, mean_count)
print(sizes.round(2), largest)
`,
          check: { vars: ['counts', 'sizes', 'mean_count', 'largest'] },
          hints: [
            '<p>Draw <code>counts</code> before <code>sizes</code>: swapping the order changes both arrays.</p>',
            '<p><code>sizes = rng.lognormal(mean=7, sigma=1, size=5)</code>, then <code>counts.mean()</code> and <code>sizes.max()</code>.</p>',
          ],
          takeaway: '<p>Run the cell twice: the numbers do not change. Seeding every simulation is what makes a capital model auditable; without it, nobody can reproduce last quarter\'s figures.</p>',
        },
        {
          id: 'py-sim-2', title: 'Frequency times severity',
          body: `
<p>A collective risk model: each simulated year has a Poisson number of claims <code>N</code> (mean 2.5), and each claim has a lognormal size (<code>mean=8</code>, <code>sigma=1.2</code>). The year's aggregate loss is the sum of its claim sizes.</p>
<p>Fast recipe: draw all the counts, then all the claim sizes in one go (<code>N.sum()</code> of them), and add each size to the year it belongs to. <code>np.repeat(np.arange(n_sims), N.astype(np.intp))</code> gives each claim its year number (<code>.astype(np.intp)</code> turns the counts into the integer type <code>np.repeat</code> expects on every computer, including this browser's 32-bit Python), and <code>np.bincount(year, weights=sizes, minlength=n_sims)</code> sums the sizes by year.</p>
<p><b>Task:</b> with <code>rng = np.random.default_rng(42)</code> and <code>n_sims = 10000</code>, draw <code>N = rng.poisson(2.5, size=n_sims)</code> first, then <code>sizes = rng.lognormal(mean=8, sigma=1.2, size=N.sum())</code>, and store the aggregate loss for each year in <code>agg</code>, a numpy array of length 10,000 (0 for years with no claims).</p>`,
          files: [],
          starter: `import numpy as np

rng = np.random.default_rng(42)
n_sims = 10000
`,
          solution: `import numpy as np

rng = np.random.default_rng(42)
n_sims = 10000

N = rng.poisson(2.5, size=n_sims)
sizes = rng.lognormal(mean=8, sigma=1.2, size=N.sum())
year = np.repeat(np.arange(n_sims), N.astype(np.intp))
agg = np.bincount(year, weights=sizes, minlength=n_sims)
print(N[:10])
print(agg[:10].round(0))
`,
          check: { vars: ['agg'] },
          hints: [
            "<p>Keep the order: all of <code>N</code> first, then all the sizes. Drawing one year's sizes inside a loop also works, as long as the counts were drawn first.</p>",
            '<p><code>year = np.repeat(np.arange(n_sims), N.astype(np.intp))</code> repeats each year number once per claim, lining up with <code>sizes</code>.</p>',
            '<p><code>agg = np.bincount(year, weights=sizes, minlength=n_sims)</code>. Without <code>minlength</code>, trailing years with no claims would be missing.</p>',
          ],
          takeaway: '<p>Vectorised code avoids a Python loop over ten thousand years. Getting the same <code>agg</code> from a loop (draw <code>N[k]</code> sizes for year <code>k</code>) is a good check that the fast version is right.</p>',
        },
        {
          id: 'py-sim-3', title: 'Mean, VaR and TVaR',
          body: `
<p>Risk measures read off the simulated distribution:</p>
<ul>
<li><b>VaR</b> at 99%: the 99th percentile, <code>np.percentile(agg, 99)</code> (numpy's default linear interpolation).</li>
<li><b>TVaR</b> at 99%: the average of the simulated losses <b>at or above</b> the VaR.</li>
</ul>
<p><b>Task:</b> the starter rebuilds <code>agg</code> from the last step. Store <code>mean_loss</code> (the average of <code>agg</code>), <code>var_99</code> and <code>tvar_99</code>, all floats, unrounded. Also store <code>theory_mean</code>, the exact expected aggregate loss <code>2.5 * np.exp(8 + 1.2 ** 2 / 2)</code>, to compare with the simulation.</p>`,
          files: [],
          starter: `import numpy as np

rng = np.random.default_rng(42)
n_sims = 10000
N = rng.poisson(2.5, size=n_sims)
sizes = rng.lognormal(mean=8, sigma=1.2, size=N.sum())
agg = np.bincount(np.repeat(np.arange(n_sims), N.astype(np.intp)), weights=sizes, minlength=n_sims)
`,
          solution: `import numpy as np

rng = np.random.default_rng(42)
n_sims = 10000
N = rng.poisson(2.5, size=n_sims)
sizes = rng.lognormal(mean=8, sigma=1.2, size=N.sum())
agg = np.bincount(np.repeat(np.arange(n_sims), N.astype(np.intp)), weights=sizes, minlength=n_sims)

mean_loss = float(agg.mean())
var_99 = float(np.percentile(agg, 99))
tvar_99 = float(agg[agg >= var_99].mean())
theory_mean = 2.5 * np.exp(8 + 1.2 ** 2 / 2)
print(round(mean_loss), round(theory_mean))
print(round(var_99), round(tvar_99))
`,
          check: { vars: ['mean_loss', 'var_99', 'tvar_99', 'theory_mean'] },
          hints: [
            '<p><code>np.percentile</code> takes a percentage (99), while <code>np.quantile</code> takes a probability (0.99). <code>np.percentile(agg, 0.99)</code> is the 1% point, a tiny number.</p>',
            '<p>Filter with a True/False array: <code>agg[agg &gt;= var_99]</code>, then <code>.mean()</code>.</p>',
            '<p>For one lognormal claim, <code>E[X] = exp(mu + sigma ** 2 / 2)</code>; multiply by the expected count 2.5.</p>',
          ],
          takeaway: '<p>The simulated mean lands close to the theoretical one; the gap is simulation error, which shrinks like one over the square root of the number of simulations. Tail measures such as TVaR rest on only the worst 100 years here, so they are far noisier than the mean.</p>',
        },
        {
          id: 'py-sim-4', title: 'Per-claim excess of loss',
          body: `
<p>An excess-of-loss reinsurance treaty pays the part of each <b>claim</b> above a retention of 25,000. Per claim, the reinsurer pays <code>max(size - 25000, 0)</code> and the insurer keeps <code>min(size, 25000)</code>.</p>
<p><b>Task:</b> using the same simulation (the starter keeps <code>sizes</code> and the <code>year</code> of each claim), store:</p>
<ul>
<li><code>ceded_mean</code>: the average ceded amount per simulated <b>year</b> (total ceded over all years divided by 10,000)</li>
<li><code>retained_var_99</code>: the 99th percentile of the insurer's retained aggregate loss per year, using <code>np.percentile</code></li>
</ul>
<p>Both floats, unrounded.</p>`,
          files: [],
          starter: `import numpy as np

rng = np.random.default_rng(42)
n_sims = 10000
N = rng.poisson(2.5, size=n_sims)
sizes = rng.lognormal(mean=8, sigma=1.2, size=N.sum())
year = np.repeat(np.arange(n_sims), N.astype(np.intp))
agg = np.bincount(year, weights=sizes, minlength=n_sims)

retention = 25000
`,
          solution: `import numpy as np

rng = np.random.default_rng(42)
n_sims = 10000
N = rng.poisson(2.5, size=n_sims)
sizes = rng.lognormal(mean=8, sigma=1.2, size=N.sum())
year = np.repeat(np.arange(n_sims), N.astype(np.intp))
agg = np.bincount(year, weights=sizes, minlength=n_sims)

retention = 25000
ceded = np.maximum(sizes - retention, 0)
retained = np.minimum(sizes, retention)

ceded_mean = float(ceded.sum() / n_sims)
retained_agg = np.bincount(year, weights=retained, minlength=n_sims)
retained_var_99 = float(np.percentile(retained_agg, 99))
print(round(ceded_mean, 2), round(retained_var_99, 2))
print(round(float(np.percentile(agg, 99)), 2))
`,
          check: { vars: ['ceded_mean', 'retained_var_99'] },
          hints: [
            '<p>Apply the retention to each claim in <code>sizes</code>, before adding up by year: <code>np.minimum(sizes, retention)</code> and <code>np.maximum(sizes - retention, 0)</code>.</p>',
            '<p>Capping the yearly aggregate at 25,000 instead would be a stop-loss (aggregate) treaty, a different contract.</p>',
            '<p><code>retained_agg = np.bincount(year, weights=retained, minlength=n_sims)</code>, then <code>np.percentile(retained_agg, 99)</code>.</p>',
          ],
          takeaway: '<p>Compare the retained 99% VaR with the gross one printed by the solution: the treaty cuts the tail sharply while ceding only a modest share of the mean. That trade, capital relief against reinsurance premium, is the core of reinsurance buying.</p>',
        },
      ],
    },
    // ------------------------------------------------------------------ 7
    {
      id: 'py-mortality', title: 'A life table in pandas', short: 'Mortality', minutes: 20, level: 'Advanced',
      intro: `
<p><code>mortality.csv</code> is an invented life table: for each age <code>x</code> from 30 to 90, <code>qx</code> is the probability that a life aged <code>x</code> dies within a year. Everything in life contingencies builds on it:</p>
<ul>
<li><code>px = 1 - qx</code> is the one-year survival probability.</li>
<li><code>tpx</code>, the probability of surviving <code>t</code> years from age <code>x</code>, is the product <code>px * p(x+1) * … * p(x+t-1)</code>: a cumulative product.</li>
<li><code>s.shift(1, fill_value=1.0)</code> moves a Series down one place and puts 1 at the top, turning "survive this year too" into "survived to the start of this year".</li>
</ul>`,
      steps: [
        {
          id: 'py-mortality-1', title: 'Survival probabilities',
          body: `
<p><b>Task:</b> store in <code>surv</code> a Series indexed by age 60 to 90 (integers, ascending) whose value at age <code>y</code> is the probability that a life aged 60 survives to age <code>y</code>. So <code>surv[60] = 1</code> and <code>surv[61] = 1 - q60</code>. Then store <code>p_60_70 = surv[70]</code>, the probability of surviving ten years, as a float.</p>`,
          files: ['mortality.csv'],
          starter: `import pandas as pd

mort = pd.read_csv('mortality.csv')
print(mort.head())
`,
          solution: `import pandas as pd

mort = pd.read_csv('mortality.csv')
m = mort[mort['age'] >= 60].set_index('age')
surv = (1 - m['qx']).cumprod().shift(1, fill_value=1.0)
p_60_70 = float(surv[70])
print(surv.head())
print(p_60_70)
`,
          check: { vars: ['surv', 'p_60_70'] },
          hints: [
            "<p>Keep ages 60 and over and make age the index: <code>mort[mort['age'] &gt;= 60].set_index('age')</code>.</p>",
            "<p><code>(1 - m['qx']).cumprod()</code> at age <code>y</code> is the probability of surviving to <code>y + 1</code>: one place too far. Shift it down one with <code>fill_value=1.0</code>.</p>",
            "<p><code>surv = (1 - m['qx']).cumprod().shift(1, fill_value=1.0)</code></p>",
          ],
          takeaway: '<p>Off-by-one errors are the classic life table bug. Always check the first two values by hand: survival to the starting age is 1, and one year later it is <code>1 - qx</code>.</p>',
        },
        {
          id: 'py-mortality-2', title: 'Curtate life expectancy',
          body: `
<p>The <b>curtate expectation of life</b> at 60 is the expected number of whole future years lived: <code>e60 = 1p60 + 2p60 + 3p60 + …</code>. This table stops at age 90, so stop the sum there: add the survival probabilities to ages 61 through 90.</p>
<p><b>Task:</b> write a function <code>curtate_e(x)</code> that does this for any starting age <code>x</code> from 30 to 89, and store <code>e60 = curtate_e(60)</code> and <code>e75 = curtate_e(75)</code> (floats, unrounded).</p>`,
          files: ['mortality.csv'],
          starter: `import pandas as pd

mort = pd.read_csv('mortality.csv').set_index('age')


def curtate_e(x):
    return 0.0


e60 = curtate_e(60)
e75 = curtate_e(75)
print(e60, e75)
`,
          solution: `import pandas as pd

mort = pd.read_csv('mortality.csv').set_index('age')


def curtate_e(x):
    px = 1 - mort.loc[x:89, 'qx']
    return float(px.cumprod().sum())


e60 = curtate_e(60)
e75 = curtate_e(75)
print(e60, e75)
`,
          check: { vars: ['e60', 'e75'] },
          hints: [
            "<p><code>(1 - mort.loc[x:89, 'qx']).cumprod()</code> gives survival from <code>x</code> to ages <code>x + 1</code> through 90. Label slices with <code>.loc</code> include both ends.</p>",
            "<p>Sum it. Do not include 1 for age <code>x</code> itself: that would be the expectation of an annuity-due, one more than <code>e</code>.</p>",
          ],
          takeaway: '<p>Truncating the table at 90 understates life expectancy slightly, since some lives survive past 90. Real tables run to 110 or 120 for this reason; a cut-off table should state its closing assumption.</p>',
        },
        {
          id: 'py-mortality-3', title: 'Pricing a term insurance',
          body: `
<p>A 20-year term insurance on a life aged 60 pays <b>100,000</b> at the end of the year of death, if death occurs within 20 years. At 5% interest, with <code>v = 1 / 1.05</code>, the actuarial present value is:</p>
<p><code>APV = 100000 * sum over k = 0..19 of v ** (k + 1) * kp60 * q(60 + k)</code></p>
<p>Premiums of <code>P</code> are paid at the start of each year while the life is alive, for up to 20 years. Their APV is <code>P * ä</code>, with <code>ä = sum over k = 0..19 of v ** k * kp60</code>.</p>
<p><b>Task:</b> store <code>apv_term</code> (unrounded), <code>annuity</code> (the value of <code>ä</code>, unrounded) and <code>net_premium = apv_term / annuity</code> rounded to 2 decimals.</p>`,
          files: ['mortality.csv'],
          starter: `import numpy as np
import pandas as pd

mort = pd.read_csv('mortality.csv').set_index('age')
q = mort.loc[60:79, 'qx'].to_numpy()   # q60 .. q79
k = np.arange(20)                      # 0 .. 19
v = 1 / 1.05
`,
          solution: `import numpy as np
import pandas as pd

mort = pd.read_csv('mortality.csv').set_index('age')
q = mort.loc[60:79, 'qx'].to_numpy()   # q60 .. q79
k = np.arange(20)                      # 0 .. 19
v = 1 / 1.05

kp = np.concatenate([[1.0], np.cumprod(1 - q)[:-1]])   # kp60 for k = 0 .. 19
apv_term = 100000 * np.sum(v ** (k + 1) * kp * q)
annuity = np.sum(v ** k * kp)
net_premium = round(float(apv_term / annuity), 2)
print(apv_term, annuity, net_premium)
`,
          check: { vars: ['apv_term', 'annuity', 'net_premium'] },
          hints: [
            '<p>You need <code>kp60</code> for <code>k = 0</code> to 19: start at 1, then the running product of <code>1 - q</code>, dropping its last value.</p>',
            '<p><code>kp = np.concatenate([[1.0], np.cumprod(1 - q)[:-1]])</code> lines up with <code>k</code> and <code>q</code>; each term of the insurance is <code>v ** (k + 1) * kp * q</code>.</p>',
            '<p>The benefit is paid at the end of the year (<code>v ** (k + 1)</code>); premiums at the start (<code>v ** k</code>).</p>',
          ],
          takeaway: '<p>The equivalence principle again, now with mortality: expected discounted premiums equal expected discounted benefits. Swap in a different <code>qx</code> column and the same twelve lines price a different product, which is why actuaries script these calculations.</p>',
        },
      ],
    },
  ],
};
