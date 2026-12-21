package com.ryzora.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

private val AnalyticsBrown = Color(0xFF382B25)
private val AnalyticsAccent = Color(0xFFB8794A)
private val AnalyticsCard = Color(0xFFFFFDFA)

@Composable
fun AnalyticsScreen(report: SalesReport?, loading: Boolean, error: String?, onRefresh: () -> Unit, modifier: Modifier = Modifier) {
    val data = report
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 16.dp), contentPadding = PaddingValues(top = 14.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column {
                    Text("Sales analytics", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = AnalyticsBrown)
                    Text("Last 7 days · cancelled orders excluded from revenue", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                }
                TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
            }
        }
        if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth(), color = AnalyticsAccent) }
        if (error != null) item { Text(error, color = MaterialTheme.colorScheme.error) }
        if (data != null) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AnalyticsMetric("Today's revenue", analyticsMoney(data.todayRevenue), Modifier.weight(1f))
                        AnalyticsMetric("Today's orders", data.todayOrders.toString(), Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AnalyticsMetric("7-day revenue", analyticsMoney(data.sevenDayRevenue), Modifier.weight(1f))
                        AnalyticsMetric("7-day orders", data.sevenDayOrders.toString(), Modifier.weight(1f))
                    }
                    AnalyticsMetric("Average order value", analyticsMoney(data.averageOrderValue), Modifier.fillMaxWidth())
                }
            }
            item {
                Card(colors = CardDefaults.cardColors(containerColor = AnalyticsCard), shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text("Daily revenue", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = AnalyticsBrown)
                        val maxRevenue = (data.daily.maxOfOrNull { it.revenue } ?: 0.0).coerceAtLeast(1.0)
                        Row(Modifier.fillMaxWidth().height(190.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
                            data.daily.forEach { day ->
                                Column(Modifier.weight(1f).fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
                                    Text(if (day.revenue > 0) analyticsCompactMoney(day.revenue) else "-", style = MaterialTheme.typography.labelSmall, color = Color.Gray, maxLines = 1)
                                    Spacer(Modifier.height(5.dp))
                                    Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.BottomCenter) {
                                        Box(Modifier.fillMaxWidth(0.72f).fillMaxHeight((day.revenue / maxRevenue).toFloat().coerceAtLeast(if (day.revenue > 0) 0.04f else 0f)).background(AnalyticsAccent, RoundedCornerShape(topStart = 7.dp, topEnd = 7.dp)))
                                    }
                                    Spacer(Modifier.height(6.dp))
                                    Text(day.label, style = MaterialTheme.typography.labelSmall, color = AnalyticsBrown, maxLines = 1)
                                    Text(day.orderCount.toString() + " orders", style = MaterialTheme.typography.labelSmall, color = Color.Gray, maxLines = 1)
                                }
                            }
                        }
                    }
                }
            }
            item {
                Card(colors = CardDefaults.cardColors(containerColor = AnalyticsCard), shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Order status breakdown", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = AnalyticsBrown)
                        data.statuses.forEach { item ->
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text(item.status.replaceFirstChar { it.uppercase() }, color = AnalyticsBrown)
                                Text(item.count.toString(), fontWeight = FontWeight.Bold, color = AnalyticsBrown)
                            }
                            if (item != data.statuses.lastOrNull()) HorizontalDivider(color = Color(0xFFE9E1D8))
                        }
                    }
                }
            }
        } else if (!loading && error == null) {
            item { Text("No sales report data available.", color = Color.Gray) }
        }
    }
}

@Composable
private fun AnalyticsMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = AnalyticsCard), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = Color.Gray)
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = AnalyticsBrown)
        }
    }
}

private fun analyticsMoney(value: Double): String = "৳" + "%,.2f".format(value)
private fun analyticsCompactMoney(value: Double): String = if (value >= 1000) "৳" + "%.1fk".format(value / 1000.0) else "৳" + "%.0f".format(value)
