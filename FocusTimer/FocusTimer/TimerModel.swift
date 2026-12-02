import Foundation
import Combine
import UserNotifications

/// 90分タイマー。
/// 残り時間は「終了予定時刻」から計算するので、アプリを閉じても時間は進む。
/// 終了予定時刻に届くローカル通知を予約しておき、90分たったら知らせる。
final class TimerModel: ObservableObject {
    static let sessionMinutes = 90
    static let totalSeconds = sessionMinutes * 60

    @Published var remainingSeconds: Int = TimerModel.totalSeconds
    @Published var isRunning: Bool = false
    @Published var completedToday: Bool = false

    private var timer: Timer?
    private let defaults = UserDefaults.standard
    private let defaultsKey = "focusTimer.completedDates"
    /// 計測中の終了予定時刻（アプリが終了されても復元できるよう保存する）
    private let endDateKey = "focusTimer.endDate"
    /// 一時停止中の残り秒数
    private let pausedRemainingKey = "focusTimer.pausedRemaining"
    private let notificationID = "focusTimer.finished"

    private let dayFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    init() {
        restore()
    }

    var progress: Double {
        1.0 - Double(remainingSeconds) / Double(Self.totalSeconds)
    }

    var formattedTime: String {
        let minutes = remainingSeconds / 60
        let seconds = remainingSeconds % 60
        return String(format: "%02d:%02d", minutes, seconds)
    }

    // MARK: - 操作

    func start() {
        guard !isRunning, remainingSeconds > 0 else { return }
        let endDate = Date().addingTimeInterval(TimeInterval(remainingSeconds))
        defaults.set(endDate, forKey: endDateKey)
        defaults.removeObject(forKey: pausedRemainingKey)
        isRunning = true
        startTicking()
        scheduleNotification(at: endDate)
    }

    func pause() {
        guard isRunning else { return }
        updateRemaining()
        stopTicking()
        isRunning = false
        defaults.removeObject(forKey: endDateKey)
        defaults.set(remainingSeconds, forKey: pausedRemainingKey)
        cancelNotification()
    }

    func reset() {
        stopTicking()
        isRunning = false
        defaults.removeObject(forKey: endDateKey)
        defaults.removeObject(forKey: pausedRemainingKey)
        remainingSeconds = Self.totalSeconds
        cancelNotification()
    }

    /// アプリが前面に戻ったときに呼ぶ。閉じていた間の経過を反映する。
    func refresh() {
        if isRunning {
            tick()
        }
        completedToday = completedDates().contains(todayKey())
    }

    // MARK: - 計測

    private var endDate: Date? {
        defaults.object(forKey: endDateKey) as? Date
    }

    private func restore() {
        completedToday = completedDates().contains(todayKey())
        if let endDate {
            if endDate > Date() {
                isRunning = true
                updateRemaining()
                startTicking()
            } else {
                // 閉じている間に90分が終わっていた
                finish(endDate: endDate)
            }
        } else if defaults.object(forKey: pausedRemainingKey) != nil {
            let paused = defaults.integer(forKey: pausedRemainingKey)
            remainingSeconds = min(max(paused, 0), Self.totalSeconds)
        }
    }

    private func startTicking() {
        timer?.invalidate()
        let timer = Timer(timeInterval: 1, repeats: true) { [weak self] _ in
            self?.tick()
        }
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
    }

    private func stopTicking() {
        timer?.invalidate()
        timer = nil
    }

    private func updateRemaining() {
        guard let endDate else { return }
        remainingSeconds = max(0, Int(endDate.timeIntervalSinceNow.rounded(.up)))
    }

    private func tick() {
        guard let endDate else { return }
        updateRemaining()
        if remainingSeconds == 0 {
            finish(endDate: endDate)
        }
    }

    private func finish(endDate: Date) {
        stopTicking()
        isRunning = false
        remainingSeconds = 0
        defaults.removeObject(forKey: endDateKey)
        defaults.removeObject(forKey: pausedRemainingKey)
        // 日付をまたいで終わっても、始めた日の達成として記録する
        markCompleted(on: endDate.addingTimeInterval(-TimeInterval(Self.totalSeconds)))
    }

    // MARK: - 通知

    private func scheduleNotification(at endDate: Date) {
        let center = UNUserNotificationCenter.current()
        let id = notificationID
        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = "今日の90分、達成"
            content.body = "おつかれさま。今日はここでおしまい。"
            content.sound = .default
            let interval = max(1, endDate.timeIntervalSinceNow)
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
            center.removePendingNotificationRequests(withIdentifiers: [id])
            center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
        }
    }

    private func cancelNotification() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [notificationID])
    }

    // MARK: - 記録

    private func todayKey() -> String {
        dayFormatter.string(from: Date())
    }

    private func completedDates() -> Set<String> {
        let stored = defaults.stringArray(forKey: defaultsKey) ?? []
        return Set(stored)
    }

    private func markCompleted(on date: Date) {
        var dates = completedDates()
        dates.insert(dayFormatter.string(from: date))
        defaults.set(Array(dates), forKey: defaultsKey)
        completedToday = dates.contains(todayKey())
    }

    /// 連続日数。今日がまだでも、昨日まで続いていれば途切れていない扱いにする。
    func streakCount() -> Int {
        let dates = completedDates()
        let calendar = Calendar.current
        var cursor = Date()
        if !dates.contains(dayFormatter.string(from: cursor)) {
            guard let yesterday = calendar.date(byAdding: .day, value: -1, to: cursor) else { return 0 }
            cursor = yesterday
        }
        var count = 0
        while dates.contains(dayFormatter.string(from: cursor)) {
            count += 1
            guard let previous = calendar.date(byAdding: .day, value: -1, to: cursor) else { break }
            cursor = previous
        }
        return count
    }
}
