import UIKit
import UniformTypeIdentifiers

// Sharing a page to GIFT goes straight to the app's Add Item screen, with
// the link filled in. Nothing is asked here.
class ShareViewController: UIViewController {

    private let appGroupID = "group.com.giftapp.gift.shared"
    private let pendingKey = "pendingShareUrl"

    private var sharedURL: String?
    private var didAppear = false
    private var didOpen = false
    private var didClose = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        loadSharedURL { [weak self] url in
            DispatchQueue.main.async {
                guard let self = self else { return }
                guard let url = url else {
                    self.showCard(title: "No link found", message: "Try sharing from the item's own page.")
                    return
                }
                self.sharedURL = url
                self.openGiftIfReady()
            }
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        didAppear = true
        openGiftIfReady()
    }

    // MARK: - Reading the link

    private func loadSharedURL(completion: @escaping (String?) -> Void) {
        let items = extensionContext?.inputItems as? [NSExtensionItem] ?? []
        let attachments = items.flatMap { $0.attachments ?? [] }

        for type in [UTType.url.identifier, UTType.plainText.identifier] {
            guard let attachment = attachments.first(where: { $0.hasItemConformingToTypeIdentifier(type) }) else {
                continue
            }
            attachment.loadItem(forTypeIdentifier: type) { [weak self] data, _ in
                if let url = data as? URL {
                    completion(url.absoluteString)
                } else {
                    completion((data as? String).flatMap { self?.firstURL(in: $0) })
                }
            }
            return
        }
        completion(nil)
    }

    private func firstURL(in text: String) -> String? {
        let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
        let range = NSRange(location: 0, length: text.utf16.count)
        return detector?.firstMatch(in: text, options: [], range: range)?.url?.absoluteString
    }

    // MARK: - Opening GIFT

    private func openGiftIfReady() {
        // The app can only be reached once this view is on screen
        guard didAppear, !didOpen, let shared = sharedURL else { return }
        didOpen = true

        guard let link = giftLink(for: shared) else {
            return showCard(title: "Couldn't read that link", message: "Copy it and paste it into GIFT instead.")
        }
        // extensionContext.open() does nothing from a share sheet, so ask the
        // hosting application, which is further up the responder chain.
        var responder: UIResponder? = self
        while let current = responder {
            if let application = current as? UIApplication {
                open(link, with: application) { [weak self] success in
                    if success {
                        self?.close()
                    } else {
                        self?.saveForLater(link)
                    }
                }
                return
            }
            responder = current.next
        }
        saveForLater(link)
    }

    // UIApplication.open(_:options:completionHandler:), which extensions can't
    // call by name.
    private func open(_ link: URL, with application: UIApplication, completion: @escaping (Bool) -> Void) {
        let selector = NSSelectorFromString("openURL:options:completionHandler:")
        guard application.responds(to: selector), let method = application.method(for: selector) else {
            return completion(false)
        }
        typealias OpenURL = @convention(c) (
            NSObject, Selector, NSURL, NSDictionary, @escaping @convention(block) (Bool) -> Void
        ) -> Void
        unsafeBitCast(method, to: OpenURL.self)(application, selector, link as NSURL, NSDictionary()) { success in
            DispatchQueue.main.async { completion(success) }
        }
    }

    private func giftLink(for shared: String) -> URL? {
        var components = URLComponents()
        components.scheme = "gift"
        components.host = "add-item"
        components.queryItems = [
            URLQueryItem(name: "url", value: shared),
            // Tells two shares of the same page apart
            URLQueryItem(name: "shared", value: String(Int(Date().timeIntervalSince1970 * 1000))),
        ]
        // Left alone, a plus would be read back as a space
        components.percentEncodedQuery = components.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        return components.url
    }

    // The app picks this up the next time it's opened
    private func saveForLater(_ link: URL) {
        UserDefaults(suiteName: appGroupID)?.set(link.absoluteString, forKey: pendingKey)
        showCard(title: "Saved for GIFT", message: "Open the GIFT app and your item will be waiting.")
    }

    // MARK: - Card

    private func showCard(title: String, message: String) {
        view.backgroundColor = UIColor.black.withAlphaComponent(0.35)

        let titleLabel = UILabel()
        titleLabel.text = title
        titleLabel.font = .systemFont(ofSize: 17, weight: .semibold)
        titleLabel.textColor = .black
        titleLabel.textAlignment = .center

        let messageLabel = UILabel()
        messageLabel.text = message
        messageLabel.font = .systemFont(ofSize: 15)
        messageLabel.textColor = .darkGray
        messageLabel.textAlignment = .center
        messageLabel.numberOfLines = 0

        let button = UIButton(type: .system)
        button.setTitle("OK", for: .normal)
        button.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        button.backgroundColor = .black
        button.setTitleColor(.white, for: .normal)
        button.layer.cornerRadius = 12
        button.addTarget(self, action: #selector(close), for: .touchUpInside)

        let stack = UIStackView(arrangedSubviews: [titleLabel, messageLabel, button])
        stack.axis = .vertical
        stack.spacing = 8
        stack.setCustomSpacing(20, after: messageLabel)
        stack.isLayoutMarginsRelativeArrangement = true
        stack.layoutMargins = UIEdgeInsets(top: 24, left: 20, bottom: 20, right: 20)
        stack.backgroundColor = .white
        stack.layer.cornerRadius = 20
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            stack.widthAnchor.constraint(equalToConstant: 300),
            button.heightAnchor.constraint(equalToConstant: 48),
        ])
    }

    @objc private func close() {
        guard !didClose else { return }
        didClose = true
        extensionContext?.completeRequest(returningItems: nil)
    }
}
