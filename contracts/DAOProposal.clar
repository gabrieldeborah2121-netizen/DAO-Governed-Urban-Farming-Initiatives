(define-constant ERR_NOT_AUTHORIZED u100)
(define-constant ERR_ALREADY_EXISTS u101)
(define-constant ERR_INVALID_PROPOSAL u102)
(define-constant ERR_PROPOSAL_EXPIRED u103)
(define-constant ERR_INVALID_STAKE u104)
(define-constant ERR_INVALID_TITLE u105)
(define-constant ERR_INVALID_DESCRIPTION u106)
(define-constant ERR_INVALID_END_BLOCK u107)
(define-constant ERR_INVALID_STATUS u108)
(define-constant ERR_MAX_PROPOSALS_EXCEEDED u109)
(define-constant ERR_INVALID_BUDGET u110)
(define-constant ERR_INVALID_LOCATION u111)
(define-constant ERR_INVALID_CROP_TYPE u112)
(define-constant ERR_INVALID_VOTING_THRESHOLD u113)
(define-constant ERR_PROPOSAL_NOT_FOUND u114)
(define-constant ERR_UPDATE_NOT_ALLOWED u115)
(define-constant ERR_INVALID_UPDATE_PARAM u116)
(define-constant ERR_AUTHORITY_NOT_SET u117)
(define-constant ERR_INVALID_TIMESTAMP u118)
(define-constant ERR_INVALID_DURATION u119)
(define-constant ERR_INVALID_CATEGORY u120)
(define-constant MIN_STAKE_AMOUNT u1000)
(define-constant PROPOSAL_DURATION u1440)
(define-constant MAX_PROPOSALS u500)
(define-constant MIN_BUDGET u500)
(define-constant MAX_BUDGET u1000000)
(define-constant MIN_TITLE_LEN u5)
(define-constant MAX_TITLE_LEN u100)
(define-constant MIN_DESC_LEN u20)
(define-constant MAX_DESC_LEN u500)
(define-constant MIN_DURATION u720)
(define-constant MAX_DURATION u10080)
(define-data-var next-proposal-id uint u1)
(define-data-var max-proposals uint u500)
(define-data-var proposal-fee uint u500)
(define-data-var authority-contract (optional principal) none)
(define-map Proposals
  { proposal-id: uint }
  {
    creator: principal,
    title: (string-ascii 100),
    description: (string-ascii 500),
    stake-amount: uint,
    created-at: uint,
    end-block: uint,
    status: (string-ascii 20),
    budget-requested: uint,
    location: (string-ascii 100),
    crop-type: (string-ascii 50),
    voting-threshold: uint,
    category: (string-ascii 50)
  }
)
(define-map ProposalsByTitle
  (string-ascii 100)
  uint
)
(define-map ProposalUpdates
  { proposal-id: uint }
  {
    update-title: (string-ascii 100),
    update-description: (string-ascii 500),
    update-budget: uint,
    update-timestamp: uint,
    updater: principal
  }
)
(define-read-only (get-proposal (id uint))
  (map-get? Proposals { proposal-id: id })
)
(define-read-only (get-proposal-updates (id uint))
  (map-get? ProposalUpdates { proposal-id: id })
)
(define-read-only (is-proposal-registered (title (string-ascii 100)))
  (is-some (map-get? ProposalsByTitle title))
)
(define-private (validate-title (title (string-ascii 100)))
  (if (and (>= (len title) MIN_TITLE_LEN) (<= (len title) MAX_TITLE_LEN))
    (ok true)
    (err ERR_INVALID_TITLE)
  )
)
(define-private (validate-description (desc (string-ascii 500)))
  (if (and (>= (len desc) MIN_DESC_LEN) (<= (len desc) MAX_DESC_LEN))
    (ok true)
    (err ERR_INVALID_DESCRIPTION)
  )
)
(define-private (validate-stake (stake uint))
  (if (>= stake MIN_STAKE_AMOUNT)
    (ok true)
    (err ERR_INVALID_STAKE)
  )
)
(define-private (validate-budget (budget uint))
  (if (and (>= budget MIN_BUDGET) (<= budget MAX_BUDGET))
    (ok true)
    (err ERR_INVALID_BUDGET)
  )
)
(define-private (validate-location (loc (string-ascii 100)))
  (if (> (len loc) u0)
    (ok true)
    (err ERR_INVALID_LOCATION)
  )
)
(define-private (validate-crop-type (crop (string-ascii 50)))
  (if (or (is-eq crop "vegetables") (is-eq crop "fruits") (is-eq crop "grains"))
    (ok true)
    (err ERR_INVALID_CROP_TYPE)
  )
)
(define-private (validate-voting-threshold (threshold uint))
  (if (and (> threshold u0) (<= threshold u100))
    (ok true)
    (err ERR_INVALID_VOTING_THRESHOLD)
  )
)
(define-private (validate-duration (duration uint))
  (if (and (>= duration MIN_DURATION) (<= duration MAX_DURATION))
    (ok true)
    (err ERR_INVALID_DURATION)
  )
)
(define-private (validate-category (cat (string-ascii 50)))
  (if (or (is-eq cat "expansion") (is-eq cat "maintenance") (is-eq cat "new-plot"))
    (ok true)
    (err ERR_INVALID_CATEGORY)
  )
)
(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
    (ok true)
    (err ERR_INVALID_TIMESTAMP)
  )
)
(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)
(define-public (set-max-proposals (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR_INVALID_UPDATE_PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set max-proposals new-max)
    (ok true)
  )
)
(define-public (set-proposal-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR_INVALID_UPDATE_PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set proposal-fee new-fee)
    (ok true)
  )
)
(define-public (create-proposal
  (title (string-ascii 100))
  (description (string-ascii 500))
  (stake-amount uint)
  (duration uint)
  (budget-requested uint)
  (location (string-ascii 100))
  (crop-type (string-ascii 50))
  (voting-threshold uint)
  (category (string-ascii 50))
  )
  (let (
    (next-id (var-get next-proposal-id))
    (current-max (var-get max-proposals))
    (authority (var-get authority-contract))
    (end-block (+ block-height duration))
  )
    (asserts! (< next-id current-max) (err ERR_MAX_PROPOSALS_EXCEEDED))
    (try! (validate-title title))
    (try! (validate-description description))
    (try! (validate-stake stake-amount))
    (try! (validate-duration duration))
    (try! (validate-budget budget-requested))
    (try! (validate-location location))
    (try! (validate-crop-type crop-type))
    (try! (validate-voting-threshold voting-threshold))
    (try! (validate-category category))
    (asserts! (is-none (map-get? ProposalsByTitle title)) (err ERR_ALREADY_EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR_AUTHORITY_NOT_SET))))
      (try! (stx-transfer? (var-get proposal-fee) tx-sender authority-recipient))
    )
    (map-set Proposals { proposal-id: next-id }
      {
        creator: tx-sender,
        title: title,
        description: description,
        stake-amount: stake-amount,
        created-at: block-height,
        end-block: end-block,
        status: "active",
        budget-requested: budget-requested,
        location: location,
        crop-type: crop-type,
        voting-threshold: voting-threshold,
        category: category
      }
    )
    (map-set ProposalsByTitle title next-id)
    (var-set next-proposal-id (+ next-id u1))
    (print { event: "proposal-created", id: next-id })
    (ok next-id)
  )
)
(define-public (update-proposal
  (proposal-id uint)
  (update-title (string-ascii 100))
  (update-description (string-ascii 500))
  (update-budget uint)
  )
  (let ((proposal (map-get? Proposals { proposal-id: proposal-id })))
    (match proposal
      p
      (begin
        (asserts! (is-eq (get creator p) tx-sender) (err ERR_NOT_AUTHORIZED))
        (asserts! (< block-height (get end-block p)) (err ERR_PROPOSAL_EXPIRED))
        (try! (validate-title update-title))
        (try! (validate-description update-description))
        (try! (validate-budget update-budget))
        (let ((existing (map-get? ProposalsByTitle update-title)))
          (match existing
            existing-id
            (asserts! (is-eq existing-id proposal-id) (err ERR_ALREADY_EXISTS))
            true
          )
        )
        (let ((old-title (get title p)))
          (if (is-eq old-title update-title)
            (ok true)
            (begin
              (map-delete ProposalsByTitle old-title)
              (map-set ProposalsByTitle update-title proposal-id)
              (ok true)
            )
          )
        )
        (map-set Proposals { proposal-id: proposal-id }
          {
            creator: (get creator p),
            title: update-title,
            description: update-description,
            stake-amount: (get stake-amount p),
            created-at: (get created-at p),
            end-block: (get end-block p),
            status: (get status p),
            budget-requested: update-budget,
            location: (get location p),
            crop-type: (get crop-type p),
            voting-threshold: (get voting-threshold p),
            category: (get category p)
          }
        )
        (map-set ProposalUpdates { proposal-id: proposal-id }
          {
            update-title: update-title,
            update-description: update-description,
            update-budget: update-budget,
            update-timestamp: block-height,
            updater: tx-sender
          }
        )
        (print { event: "proposal-updated", id: proposal-id })
        (ok true)
      )
      (err ERR_PROPOSAL_NOT_FOUND)
    )
  )
)
(define-public (get-proposal-count)
  (ok (var-get next-proposal-id))
)
(define-public (check-proposal-existence (title (string-ascii 100)))
  (ok (is-proposal-registered title))
)