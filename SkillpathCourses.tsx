// Learning Field Guide Framer Code Component: live course catalogue with independent data requests and precise fallback states.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

const API_BASE_URL = "https://syncsphere-hiv6.onrender.com"
const COURSES_URL = `${API_BASE_URL}/assignment/course-data`
const COUNTRY_URL = `${API_BASE_URL}/assignment/country-code`

type Course = {
    courseName: string
    courseCode: string
    description: string
    mainCategory: string
    shortCourse: string
    courseType: string
    pricePaise: number
    priceUsdCents: number
    mangoId: string
    refundable: boolean
}

type CountryCode = "IN" | "US"
type RequestStatus = "loading" | "success" | "error"

type Props = {
    sectionTitle: string
    cardRadius: number
}

async function requestJson<T>(url: string, signal: AbortSignal): Promise<T> {
    const response = await fetch(url, { method: "GET", signal })
    // fetch resolves for 404/500 responses, so turn these HTTP failures into handled errors.
    if (!response.ok) throw new Error(`Request failed: ${response.status}`)
    return response.json() as Promise<T>
}

function formatPrice(
    course: Course,
    country: CountryCode | null,
    countryStatus: RequestStatus
) {
    if (countryStatus === "loading") return "Checking regional price"
    // Product decision: if country lookup fails, do not guess a currency or expose a misleading price.
    if (!country) return "Price unavailable"
    return country === "IN"
        ? new Intl.NumberFormat("en-IN", {
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 0,
          }).format(course.pricePaise / 100)
        : new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
          }).format(course.priceUsdCents / 100)
}

export default function SkillpathCourses({ sectionTitle, cardRadius }: Props) {
    const [courses, setCourses] = React.useState<Course[]>([])
    const [courseStatus, setCourseStatus] =
        React.useState<RequestStatus>("loading")
    const [country, setCountry] = React.useState<CountryCode | null>(null)
    const [countryStatus, setCountryStatus] =
        React.useState<RequestStatus>("loading")
    const [retryKey, setRetryKey] = React.useState(0)

    React.useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        setCourseStatus("loading")
        setCountryStatus("loading")

        // These calls are intentionally independent. A country error must not hide a useful course list.
        void requestJson<Course[]>(COURSES_URL, signal)
            .then((data) => {
                if (!Array.isArray(data))
                    throw new Error("Course response was not an array")
                setCourses(data)
                setCourseStatus("success")
            })
            .catch((error: unknown) => {
                if (error instanceof Error && error.name === "AbortError")
                    return
                setCourses([])
                setCourseStatus("error")
            })

        void requestJson<{ country_code: string }>(COUNTRY_URL, signal)
            .then((data) => {
                if (data.country_code !== "IN" && data.country_code !== "US")
                    throw new Error("Unsupported country")
                setCountry(data.country_code)
                setCountryStatus("success")
            })
            .catch((error: unknown) => {
                if (error instanceof Error && error.name === "AbortError")
                    return
                setCountry(null)
                setCountryStatus("error")
            })

        return () => controller.abort()
    }, [retryKey])

    const retry = () => setRetryKey((value) => value + 1)

    if (courseStatus === "loading") {
        return (
            <section style={styles.section}>
                <h2 style={styles.heading}>{sectionTitle}</h2>
                <p style={styles.muted}>Loading the live catalogue…</p>
                <div style={styles.grid}>
                    {Array.from({ length: 6 }).map((_, index) => (
                        <div
                            key={index}
                            style={{
                                ...styles.skeleton,
                                borderRadius: cardRadius,
                            }}
                        />
                    ))}
                </div>
            </section>
        )
    }

    if (courseStatus === "error") {
        return (
            <section style={styles.section}>
                <h2 style={styles.heading}>{sectionTitle}</h2>
                <div style={styles.panel}>
                    <strong style={styles.panelTitle}>
                        The course list is temporarily unavailable.
                    </strong>
                    <p style={styles.muted}>
                        The rest of your page remains available. You can retry
                        the course and country requests safely.
                    </p>
                    <button onClick={retry} style={styles.button}>
                        Try again
                    </button>
                </div>
            </section>
        )
    }

    if (courses.length === 0) {
        return (
            <section style={styles.section}>
                <h2 style={styles.heading}>{sectionTitle}</h2>
                <div style={styles.panel}>
                    <strong style={styles.panelTitle}>
                        No courses are published right now.
                    </strong>
                    <p style={styles.muted}>
                        This request succeeded with an empty course list.
                        Refresh to check again.
                    </p>
                    <button onClick={retry} style={styles.button}>
                        Refresh catalogue
                    </button>
                </div>
            </section>
        )
    }

    return (
        <section style={styles.section}>
            <h2 style={styles.heading}>{sectionTitle}</h2>
            <div style={styles.grid}>
                {courses.map((course) => {
                    const price = formatPrice(course, country, countryStatus)
                    return (
                        <article
                            key={course.mangoId || course.courseCode}
                            style={{ ...styles.card, borderRadius: cardRadius }}
                        >
                            <div style={styles.meta}>
                                <span>
                                    {course.mainCategory ||
                                        "Practical learning"}
                                </span>
                                {course.refundable && (
                                    <span style={styles.badge}>Refundable</span>
                                )}
                            </div>
                            <h3 style={styles.cardTitle}>
                                {course.courseName}
                            </h3>
                            <p style={styles.description}>
                                {course.description}
                            </p>
                            <div style={styles.cardFooter}>
                                <div>
                                    <span style={styles.priceLabel}>
                                        Course price
                                    </span>
                                    <strong
                                        style={
                                            countryStatus === "success"
                                                ? styles.price
                                                : styles.pendingPrice
                                        }
                                    >
                                        {price}
                                    </strong>
                                </div>
                                <span style={styles.type}>
                                    {course.courseType ||
                                        course.shortCourse ||
                                        "Course"}
                                </span>
                            </div>
                        </article>
                    )
                })}
            </div>
            {countryStatus === "error" && (
                <p style={styles.notice}>
                    Course details are live, but regional pricing could not be
                    verified. Prices are intentionally hidden rather than
                    guessed.
                </p>
            )}
        </section>
    )
}

SkillpathCourses.defaultProps = {
    sectionTitle: "Open the course ledger.",
    cardRadius: 16,
}

addPropertyControls(SkillpathCourses, {
    sectionTitle: {
        type: ControlType.String,
        title: "Section title",
        defaultValue: "Open the course ledger.",
    },
    cardRadius: {
        type: ControlType.Number,
        title: "Card radius",
        defaultValue: 16,
        min: 0,
        max: 36,
        step: 1,
        unit: "px",
    },
})

const styles: Record<string, React.CSSProperties> = {
    section: {
        boxSizing: "border-box",
        width: "100%",
        padding: "32px 0",
        color: "#163a33",
        fontFamily: "Manrope, Arial, sans-serif",
    },
    heading: {
        maxWidth: "14ch",
        margin: "0 0 28px",
        fontFamily: "Fraunces, Georgia, serif",
        fontSize: "clamp(34px, 5vw, 56px)",
        letterSpacing: "-0.055em",
        lineHeight: 0.98,
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
        gap: 16,
    },
    card: {
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        minHeight: 280,
        padding: 20,
        border: "1px solid rgba(22,58,51,0.18)",
        borderLeft: "7px solid #F4B63F",
        background: "#fffdf8",
    },
    meta: {
        display: "flex",
        justifyContent: "space-between",
        gap: 8,
        color: "#60786d",
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: "0.11em",
        textTransform: "uppercase",
    },
    badge: {
        padding: "4px 6px",
        border: "1px solid #bfd0c1",
        background: "#e8f0e6",
        color: "#3c644b",
    },
    cardTitle: {
        margin: "28px 0 12px",
        fontFamily: "Fraunces, Georgia, serif",
        fontSize: 25,
        lineHeight: 1.02,
        letterSpacing: "-0.04em",
    },
    description: {
        display: "-webkit-box",
        overflow: "hidden",
        margin: 0,
        color: "#62766d",
        fontSize: 14,
        lineHeight: 1.5,
        WebkitBoxOrient: "vertical",
        WebkitLineClamp: 2,
    },
    cardFooter: {
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 14,
        marginTop: "auto",
        paddingTop: 22,
    },
    priceLabel: {
        display: "block",
        marginBottom: 5,
        color: "#718177",
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: "0.13em",
        textTransform: "uppercase",
    },
    price: {
        display: "block",
        fontSize: 22,
        lineHeight: 1,
        letterSpacing: "-0.05em",
    },
    pendingPrice: {
        display: "block",
        color: "#8d8160",
        fontSize: 14,
        lineHeight: 1.2,
    },
    type: { fontSize: 11, fontWeight: 800, textAlign: "right" },
    panel: {
        display: "grid",
        gap: 12,
        padding: 24,
        border: "1px solid rgba(22,58,51,0.18)",
        background: "#fffdf8",
    },
    panelTitle: {
        fontFamily: "Fraunces, Georgia, serif",
        fontSize: 24,
        letterSpacing: "-0.035em",
    },
    muted: { margin: 0, color: "#5b7168", fontSize: 14, lineHeight: 1.55 },
    button: {
        justifySelf: "start",
        padding: "10px 13px",
        border: "1px solid #163a33",
        background: "#163a33",
        color: "#fffdf8",
        cursor: "pointer",
        fontFamily: "inherit",
        fontSize: 12,
        fontWeight: 800,
    },
    notice: {
        margin: "16px 0 0",
        color: "#8a6f30",
        fontSize: 12,
        lineHeight: 1.45,
    },
    skeleton: {
        minHeight: 280,
        border: "1px solid rgba(22,58,51,0.12)",
        background:
            "linear-gradient(105deg, #ece8df 30%, #f6f3ec 45%, #ece8df 60%)",
        backgroundSize: "220% 100%",
        animation: "skillpathShimmer 1.35s linear infinite",
    },
}
