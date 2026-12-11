import { useGetDashboardMetrics } from '../../services/reportService'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
  BarChart, Bar,
  LineChart, Line
} from 'recharts'

const COLORS = ['#dc2626', '#1e3a8a', '#3b82f6', '#64748b', '#0f172a'];

const ReportsPage = () => {
  const { data, isLoading, error } = useGetDashboardMetrics()

  if (isLoading) {
    return (
      <div className="page">
        <div className="page-header skeleton" style={{ height: 60, width: 300, marginBottom: '2rem' }} />
        <div className="charts-grid-2x2">
          {[...Array(4)].map((_, i) => <div key={i} className="chart-section skeleton" style={{ height: 350 }} />)}
        </div>
      </div>
    )
  }

  if (error || !data?.success) {
    return <div className="page text-error">Failed to load reports</div>
  }

  const { trends } = data.data

  // Helper to title-case strings
  const formatName = (str) => {
    if (!str) return '';
    return str.trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  }

  // Format data for Recharts
  const revenueData = trends.revenue.slice().reverse()
  const partsData = trends.parts?.map(p => ({ ...p, name: formatName(p.name) })) || []
  const repairsData = trends.repairs?.map(r => ({ ...r, name: formatName(r.name) })) || []

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-sub">Comprehensive overview of business performance</p>
        </div>
      </div>

      {/* 2x2 Grid for 4 Boxes */}
      <div className="dashboard-content">
        <div className="charts-grid-2x2">
          
          {/* Box 1: Revenue Trend (Area Chart) */}
          <div className="chart-section">
            <h2 className="section-title">Revenue Trend (Last 6 Months)</h2>
            <div className="chart-container-sm">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#dc2626" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#dc2626" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#64748b', fontSize: 12 }} 
                    tickFormatter={(val) => `LKR ${val > 1000 ? (val/1000).toFixed(0)+'k' : val}`}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value) => [`LKR ${value.toLocaleString()}`, 'Revenue']}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#dc2626" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" activeDot={{ r: 6, fill: '#dc2626', stroke: '#fff', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Box 2: Top Repairs Donut Chart */}
          <div className="chart-section">
            <h2 className="section-title">Most Done Repairs</h2>
            <div className="chart-container-sm">
              {repairsData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={repairsData}
                      cx="50%"
                      cy="45%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {repairsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      formatter={(value) => [`${value} jobs`, 'Count']}
                    />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '13px', color: '#475569' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-chart">No repair data available</div>
              )}
            </div>
          </div>

          {/* Box 3: Jobs Activity (Line Chart) */}
          <div className="chart-section">
            <h2 className="section-title">Jobs Activity (Last 6 Months)</h2>
            <div className="chart-container-sm">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#64748b', fontSize: 12 }} 
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value) => [`${value} jobs`, 'Activity']}
                  />
                  <Line type="monotone" dataKey="jobs" stroke="#1e3a8a" strokeWidth={3} dot={{ r: 4, fill: '#1e3a8a', strokeWidth: 0 }} activeDot={{ r: 6, fill: '#1e3a8a', stroke: '#fff', strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Box 4: Top Selling Parts Horizontal Bar Chart */}
          <div className="chart-section">
            <h2 className="section-title">Top Selling Items</h2>
            <div className="chart-container-sm">
              {partsData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={partsData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis 
                      type="category" 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#475569', fontSize: 13, fontWeight: 600, textAnchor: 'start', dx: -110 }} 
                      width={120}
                    />
                    <Tooltip 
                      cursor={{fill: '#f1f5f9'}}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      formatter={(value) => [`${value} units`, 'Sold']}
                    />
                    <Bar dataKey="value" fill="#1e3a8a" radius={[0, 4, 4, 0]} barSize={24}>
                      {partsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={index === 0 ? '#dc2626' : '#1e3a8a'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-chart">No sales data available</div>
              )}
            </div>
          </div>

        </div>
      </div>

      <style>{`
        .page { padding: 2rem; width: 100%; margin: 0; }

        .dashboard-content { display: flex; flex-direction: column; gap: 1.5rem; }
        
        .charts-grid-2x2 { 
          display: grid; 
          grid-template-columns: 1fr 1fr; 
          grid-auto-rows: minmax(380px, auto);
          gap: 1.5rem; 
        }
        
        .chart-section { 
          background: #fff; 
          padding: 1.5rem; 
          border-radius: var(--radius-xl); 
          border: 1px solid var(--color-border); 
          box-shadow: var(--shadow-sm); 
          display: flex;
          flex-direction: column;
        }
        .section-title { font-size: 1.1rem; font-weight: 700; padding-bottom: 1rem; margin-bottom: 1rem; color: var(--color-text-primary); border-bottom: 1px solid var(--color-border-light); }
        
        .chart-container-sm { flex: 1; width: 100%; min-height: 280px; }

        .empty-chart { display: flex; align-items: center; justify-content: center; height: 100%; color: var(--color-text-muted); font-size: 0.9rem; font-weight: 500; background: #f8fafc; border-radius: var(--radius-lg); border: 1px dashed var(--color-border); }

        .text-error { color: var(--color-error); }
        .text-success { color: var(--color-success); }
        .text-muted { color: var(--color-text-muted); }

        .skeleton { background: #e2e8f0; background-image: linear-gradient(90deg, #e2e8f0 0px, #f1f5f9 40px, #e2e8f0 80px); background-size: 200vw 100%; animation: shimmer 1.5s infinite linear; border:none; }
        @keyframes shimmer { to { background-position: 200vw 0; } }

        @media (max-width: 992px) {
          .charts-grid-2x2 { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  )
}

export default ReportsPage
